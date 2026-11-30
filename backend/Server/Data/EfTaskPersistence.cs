using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Server.Models;
using Server.Services.Tasks;

namespace Server.Data;

// 以 PostgreSQL 保存任務（tasks、task_capabilities、task_events、system_state）。
public sealed class EfTaskPersistence(IDbContextFactory<MediSyncDbContext> contextFactory) : ITaskPersistence
{
    private HashSet<string>? _robotIds;
    private HashSet<string>? _placeIds;

    public bool IsDurable => true;

    public async Task<IReadOnlyList<RobotTask>> LoadAllAsync(CancellationToken cancellationToken = default)
    {
        await using var db = await contextFactory.CreateDbContextAsync(cancellationToken);
        var records = await db.Tasks.AsNoTracking().Include(task => task.Capabilities).ToListAsync(cancellationToken);
        return records.Select(ToTask).ToList();
    }

    public async Task SaveAsync(RobotTask task, string source, CancellationToken cancellationToken = default)
    {
        await using var db = await contextFactory.CreateDbContextAsync(cancellationToken);
        var robots = await RobotIdsAsync(db, cancellationToken);
        var id = Guid.Parse(task.Id);
        var record = await db.Tasks.Include(t => t.Capabilities).SingleOrDefaultAsync(t => t.Id == id, cancellationToken);
        var previousStatus = record?.Status;
        if (record is null)
        {
            var places = await PlaceIdsAsync(db, cancellationToken);
            if (!places.Contains(task.Source)) throw new ArgumentException($"Unknown source place '{task.Source}'.");
            if (!places.Contains(task.Destination)) throw new ArgumentException($"Unknown destination place '{task.Destination}'.");
            record = new TaskRecord { Id = id };
            db.Tasks.Add(record);
        }

        string? KnownRobot(string? robotId) => robotId is not null && robots.Contains(robotId) ? robotId : null;
        record.TaskCode = task.TaskCode;
        record.TaskType = Snake(task.TaskType);
        record.SourcePlaceId = task.Source;
        record.DestinationPlaceId = task.Destination;
        record.Priority = task.Priority.ToString().ToLowerInvariant();
        record.Status = task.Status.ToString().ToLowerInvariant();
        record.RequestedRobotId = KnownRobot(task.RequestedRobotId);
        record.AssignedRobotId = KnownRobot(task.AssignedRobot);
        record.Dispatched = task.Dispatched;
        record.IsSimulated = task.IsSimulated;
        record.SimulationQueuedAt = Utc(task.SimulationQueuedAt);
        record.SimulationRobotId = task.SimulationRobotId;
        record.ScheduledAt = Utc(task.ScheduledAt);
        record.StartedAt = Utc(task.StartedAt);
        record.FinishedAt = Utc(task.FinishedAt);
        record.StartX = task.StartX;
        record.StartY = task.StartY;
        record.Note = task.Note;
        record.CreatedAt = new DateTimeOffset(DateTime.SpecifyKind(task.CreatedAt, DateTimeKind.Utc));

        var capabilities = task.RequiredCapabilities.Select(Snake).ToHashSet();
        record.Capabilities.RemoveAll(capability => !capabilities.Contains(capability.Capability));
        foreach (var capability in capabilities.Except(record.Capabilities.Select(c => c.Capability)))
            record.Capabilities.Add(new TaskCapabilityRecord { TaskId = id, Capability = capability });

        if (previousStatus != record.Status)
            db.TaskEvents.Add(new TaskEventRecord
            {
                TaskId = id, Status = record.Status, RobotId = record.AssignedRobotId,
                Source = source, OccurredAt = DateTimeOffset.UtcNow,
            });
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteAsync(string taskId, CancellationToken cancellationToken = default)
    {
        if (!Guid.TryParse(taskId, out var id)) return;
        await using var db = await contextFactory.CreateDbContextAsync(cancellationToken);
        await db.Tasks.Where(task => task.Id == id).ExecuteDeleteAsync(cancellationToken);
    }

    public async Task<long> NextTaskCodeNumberAsync(CancellationToken cancellationToken = default)
    {
        await using var db = await contextFactory.CreateDbContextAsync(cancellationToken);
        return await db.Database
            .SqlQueryRaw<long>($"SELECT nextval('{MediSyncDbContext.TaskCodeSequence}') AS \"Value\"")
            .SingleAsync(cancellationToken);
    }

    public async Task<string?> GetStateAsync(string key, CancellationToken cancellationToken = default)
    {
        await using var db = await contextFactory.CreateDbContextAsync(cancellationToken);
        return (await db.SystemState.AsNoTracking().SingleOrDefaultAsync(state => state.Key == key, cancellationToken))?.Value;
    }

    public async Task SetStateAsync(string key, string value, CancellationToken cancellationToken = default)
    {
        await using var db = await contextFactory.CreateDbContextAsync(cancellationToken);
        var state = await db.SystemState.SingleOrDefaultAsync(entry => entry.Key == key, cancellationToken);
        if (state is null) db.SystemState.Add(state = new SystemStateRecord { Key = key });
        state.Value = value;
        state.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
    }

    private static RobotTask ToTask(TaskRecord record) => new()
    {
        Id = record.Id.ToString(),
        TaskCode = record.TaskCode,
        TaskType = ParseSnake<TaskType>(record.TaskType),
        Source = record.SourcePlaceId,
        Destination = record.DestinationPlaceId,
        Priority = Enum.Parse<TaskPriority>(record.Priority, ignoreCase: true),
        Status = Enum.Parse<RobotTaskStatus>(record.Status, ignoreCase: true),
        RequiredCapabilities = record.Capabilities.Select(c => ParseSnake<RobotCapability>(c.Capability)).ToList(),
        RequestedRobotId = record.RequestedRobotId,
        AssignedRobot = record.AssignedRobotId,
        Dispatched = record.Dispatched,
        IsSimulated = record.IsSimulated,
        SimulationQueuedAt = record.SimulationQueuedAt,
        SimulationRobotId = record.SimulationRobotId,
        ScheduledAt = record.ScheduledAt,
        StartedAt = record.StartedAt,
        FinishedAt = record.FinishedAt,
        StartX = record.StartX,
        StartY = record.StartY,
        Note = record.Note,
        CreatedAt = record.CreatedAt.UtcDateTime,
    };

    private async Task<HashSet<string>> RobotIdsAsync(MediSyncDbContext db, CancellationToken cancellationToken) =>
        _robotIds ??= (await db.Robots.Select(robot => robot.Id).ToListAsync(cancellationToken)).ToHashSet();

    private async Task<HashSet<string>> PlaceIdsAsync(MediSyncDbContext db, CancellationToken cancellationToken) =>
        _placeIds ??= (await db.Places.Select(place => place.Id).ToListAsync(cancellationToken)).ToHashSet();

    // PostgreSQL timestamptz 只接受 UTC。
    private static DateTimeOffset? Utc(DateTimeOffset? value) => value?.ToUniversalTime();

    // WasteTransport <-> waste_transport（與 API 的 JSON 命名一致）。
    private static string Snake<TEnum>(TEnum value) where TEnum : struct, Enum =>
        Regex.Replace(value.ToString(), "(?<!^)([A-Z])", "_$1").ToLowerInvariant();

    private static TEnum ParseSnake<TEnum>(string value) where TEnum : struct, Enum =>
        Enum.Parse<TEnum>(value.Replace("_", string.Empty), ignoreCase: true);
}
