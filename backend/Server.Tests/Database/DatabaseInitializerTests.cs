using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Server.Data;
using Server.Models;
using Xunit;

namespace Server.Tests.Database;

public class DatabaseInitializerTests
{
    [Fact]
    public async Task MigrationsCreateTheRobotRosterAndPlaces()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var db = database.CreateContext();
        var robots = await db.Robots.OrderBy(robot => robot.RosName).ToListAsync();
        Assert.Equal(["C01", "C02", "M01", "M02", "W01", "W02", "W03"], robots.Select(robot => robot.Id));
        Assert.Equal("hospital_robot_3", robots.Single(robot => robot.Id == "M01").RosName);
        Assert.Equal(16, await db.Places.CountAsync());
        Assert.Equal("ward_a_2", (await db.Places.SingleAsync(place => place.SortIndex == 1)).Id);
    }

    [Fact]
    public async Task ImportsAccountsOnceAndAddsOnlyNewOnesLater()
    {
        await using var database = await TestDatabase.CreateAsync();
        var path = Path.Combine(Path.GetTempPath(), $"accounts-{Guid.NewGuid():N}.json");
        var first = new UserAccount(Guid.NewGuid().ToString(), "Judy@Example.com", "Judy", "hash-1", DateTimeOffset.UtcNow);
        try
        {
            await File.WriteAllTextAsync(path, JsonSerializer.Serialize(new[] { first }));
            await using (var db = database.CreateContext())
                Assert.Equal(1, await DatabaseInitializer.ImportAccountsAsync(db, path));
            await using (var db = database.CreateContext())
                Assert.Equal(0, await DatabaseInitializer.ImportAccountsAsync(db, path)); // safe to repeat

            // Someone registered in the file meanwhile; a duplicate email in another case is skipped.
            var second = new UserAccount(Guid.NewGuid().ToString(), "lee@example.com", "Lee", "hash-2", DateTimeOffset.UtcNow);
            var duplicate = new UserAccount(Guid.NewGuid().ToString(), "judy@example.com", "Other", "hash-3", DateTimeOffset.UtcNow);
            await File.WriteAllTextAsync(path, JsonSerializer.Serialize(new[] { first, second, duplicate }));
            await using (var db = database.CreateContext())
                Assert.Equal(1, await DatabaseInitializer.ImportAccountsAsync(db, path));

            await using var check = database.CreateContext();
            var users = await check.Users.OrderBy(user => user.Name).ToListAsync();
            Assert.Equal(["Judy", "Lee"], users.Select(user => user.Name));
            Assert.Equal("hash-1", users[0].PasswordHash); // password hashes are kept as they are
            Assert.Equal(first.Id, users[0].Id);
        }
        finally { File.Delete(path); }
    }

    [Fact]
    public async Task ImportsTheBuiltInDevelopmentAccountWhoseIdIsNotAGuid()
    {
        await using var database = await TestDatabase.CreateAsync();
        var path = Path.Combine(Path.GetTempPath(), $"accounts-{Guid.NewGuid():N}.json");
        var developer = new UserAccount("hospital-rmf-development-account", "developer@localhost.invalid", "Development User", "hash", DateTimeOffset.UtcNow);
        try
        {
            await File.WriteAllTextAsync(path, JsonSerializer.Serialize(new[] { developer }));
            await using var db = database.CreateContext();
            Assert.Equal(1, await DatabaseInitializer.ImportAccountsAsync(db, path));
            Assert.Equal("hospital-rmf-development-account", (await db.Users.SingleAsync()).Id);
        }
        finally { File.Delete(path); }
    }

    [Fact]
    public async Task MissingAccountFileImportsNothing()
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var db = database.CreateContext();
        Assert.Equal(0, await DatabaseInitializer.ImportAccountsAsync(db, "/nonexistent/accounts.json"));
    }
}
