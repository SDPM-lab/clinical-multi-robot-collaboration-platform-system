using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Server.Data;
using Server.Models;
using Server.Requests;
using Server.Services;
using Server.Services.Tasks;
using Xunit;

namespace Server.Tests.Database;

public class TaskPersistenceTests
{
    private sealed class TestHttpClientFactory : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new();
    }

    private static TaskService Service(TaskStore store) => new(store,
        new HttpTaskDispatcher(new TestHttpClientFactory(), new ConfigurationBuilder().Build(), NullLogger<HttpTaskDispatcher>.Instance),
        NullLogger<TaskService>.Instance);

    private static TaskStore Store(TestDatabase database) => new(new EfTaskPersistence(database.Factory));

    private static CreateTaskRequest Request(string source = "pharmacy", string destination = "ward_a_2") => new()
    {
        TaskType = TaskType.MedicationDelivery, Source = source, Destination = destination, Priority = TaskPriority.High,
        // A non-UTC offset, as the browser sends it: must be stored as the same instant.
        ScheduledAt = DateTimeOffset.UtcNow.AddMinutes(10).ToOffset(TimeSpan.FromHours(8)), Note = "Keep cold",
    };

    [Fact]
    public async Task ATaskSurvivesARestartWithItsWholeHistory()
    {
        await using var database = await TestDatabase.CreateAsync();
        var store = Store(database);
        var service = Service(store);

        var task = await service.CreateTaskAsync(Request());
        Assert.Equal("T0001", task.TaskCode);
        task.Dispatched = true; // sent to the PPO scheduler
        Assert.True(await service.UpdateTaskDispatchAsync(task.Id, true, "W01"));
        Assert.True(await service.UpdateTaskStatusAsync(task.Id, RobotTaskStatus.Running, robotId: "W01", source: "ppo", startPosition: (4.5, -7.25)));
        Assert.True(await service.UpdateTaskStatusAsync(task.Id, RobotTaskStatus.Completed, robotId: "W01", source: "ppo"));

        await using (var db = database.CreateContext())
        {
            var events = await db.TaskEvents.OrderBy(e => e.Id).ToListAsync();
            Assert.Equal(["pending", "assigned", "running", "completed"], events.Select(e => e.Status));
            Assert.Equal(["api", "ppo", "ppo", "ppo"], events.Select(e => e.Source));
            Assert.Equal([null, "W01", "W01", "W01"], events.Select(e => e.RobotId));
            Assert.Equal(["medication_delivery"], await db.TaskCapabilities.Select(c => c.Capability).ToListAsync());
        }

        // The backend restarts: a fresh store loads everything back from the database.
        var restarted = Store(database);
        Assert.Equal(1, await restarted.LoadAsync());
        Assert.True(restarted.TryGet(task.Id, out var loaded));
        Assert.Equal((task.TaskCode, RobotTaskStatus.Completed, "W01", TaskPriority.High, "Keep cold"),
            (loaded.TaskCode, loaded.Status, loaded.AssignedRobot, loaded.Priority, loaded.Note));
        Assert.Equal((4.5, -7.25), (loaded.StartX, loaded.StartY));
        // Same instant despite the +08:00 offset; PostgreSQL keeps microseconds (.NET keeps 0.1 µs).
        static void SameMicrosecond(DateTimeOffset? expected, DateTimeOffset? actual) =>
            Assert.True(Math.Abs((expected!.Value - actual!.Value).Ticks) < TimeSpan.TicksPerMicrosecond, $"{expected:O} vs {actual:O}");
        SameMicrosecond(task.ScheduledAt, loaded.ScheduledAt);
        SameMicrosecond(task.StartedAt, loaded.StartedAt);
        SameMicrosecond(task.FinishedAt, loaded.FinishedAt);
        Assert.Equal(task.RequiredCapabilities, loaded.RequiredCapabilities);

        // Task codes keep counting after the restart instead of starting at T0001 again.
        Assert.Equal("T0002", (await Service(restarted).CreateTaskAsync(Request())).TaskCode);
    }

    [Fact]
    public async Task UnknownPlacesAreRejectedAndNothingIsKept()
    {
        await using var database = await TestDatabase.CreateAsync();
        var store = Store(database);
        await Assert.ThrowsAsync<ArgumentException>(() => Service(store).CreateTaskAsync(Request(destination: "nowhere")));
        Assert.Empty(store.GetAll());
        await using var db = database.CreateContext();
        Assert.Equal(0, await db.Tasks.CountAsync());
    }

    [Fact]
    public async Task UnknownRobotIdsAreStoredAsEmptyInsteadOfBreakingTheForeignKey()
    {
        await using var database = await TestDatabase.CreateAsync();
        var service = Service(Store(database));
        var task = await service.CreateTaskAsync(Request());
        task.Dispatched = true;
        Assert.True(await service.UpdateTaskDispatchAsync(task.Id, true, "hospital_robot_99"));
        await using var db = database.CreateContext();
        Assert.Null((await db.Tasks.SingleAsync()).AssignedRobotId);
        Assert.Equal("assigned", (await db.Tasks.SingleAsync()).Status);
    }

    [Fact]
    public async Task CancellingDeletingAndRestartRecoveryAreRecorded()
    {
        await using var database = await TestDatabase.CreateAsync();
        var store = Store(database);
        var service = Service(store);
        var cancelled = await service.CreateTaskAsync(Request());
        var deleted = await service.CreateTaskAsync(Request());
        var requeued = await service.CreateTaskAsync(Request());
        Assert.Equal(CancelTaskResult.Success, await service.CancelPendingTaskAsync(cancelled.Id));
        Assert.Equal(DeleteTaskResult.Success, await service.DeleteTaskAsync(deleted.Id));
        requeued.Dispatched = true;
        await service.UpdateTaskDispatchAsync(requeued.Id, true, "M01");
        await service.RecoverAfterDispatcherRestartAsync(default);

        await using var db = database.CreateContext();
        Assert.Equal(2, await db.Tasks.CountAsync()); // the deleted task and its events are gone
        Assert.False(await db.TaskEvents.AnyAsync(e => e.TaskId == Guid.Parse(deleted.Id)));
        Assert.Equal("cancelled", (await db.Tasks.SingleAsync(t => t.Id == Guid.Parse(cancelled.Id))).Status);
        var recovered = await db.TaskEvents.Where(e => e.TaskId == Guid.Parse(requeued.Id)).OrderBy(e => e.Id).ToListAsync();
        Assert.Equal([("pending", "api"), ("assigned", "ppo"), ("pending", "system")], recovered.Select(e => (e.Status, e.Source)));
    }

    [Fact]
    public async Task SystemStateKeepsTheDispatcherBootIdAcrossRestarts()
    {
        await using var database = await TestDatabase.CreateAsync();
        var persistence = new EfTaskPersistence(database.Factory);
        Assert.Null(await persistence.GetStateAsync(DispatcherRestartWatcher.BootIdKey));
        await persistence.SetStateAsync(DispatcherRestartWatcher.BootIdKey, "boot-1");
        await persistence.SetStateAsync(DispatcherRestartWatcher.BootIdKey, "boot-2");
        Assert.Equal("boot-2", await new EfTaskPersistence(database.Factory).GetStateAsync(DispatcherRestartWatcher.BootIdKey));
    }
}
