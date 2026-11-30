using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.EntityFrameworkCore;
using Server.Services.Auth;
using Xunit;

namespace Server.Tests.Database;

public class AccountStoreDatabaseTests
{
    private sealed class Environment : IWebHostEnvironment
    {
        public string WebRootPath { get; set; } = "";
        public IFileProvider WebRootFileProvider { get; set; } = new NullFileProvider();
        public string ApplicationName { get; set; } = "Server";
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
        public string ContentRootPath { get; set; } = Path.GetTempPath();
        public string EnvironmentName { get; set; } = Environments.Development;
    }

    private static AccountStore Store(TestDatabase database) =>
        new(new ConfigurationBuilder().Build(), new Environment(), database.Factory);

    [Fact]
    public async Task AccountsAreStoredInTheUsersTableAndSurviveARestart()
    {
        await using var database = await TestDatabase.CreateAsync();
        var store = Store(database);
        var account = await store.RegisterAsync(" Judy@Example.com ", " Judy ", "correct horse battery");
        Assert.NotNull(account);
        Assert.Equal("judy@example.com", account!.Email);
        Assert.Null(await store.RegisterAsync("JUDY@example.com", "Again", "another password")); // same email, other case

        await using (var db = database.CreateContext())
        {
            var user = await db.Users.SingleAsync();
            Assert.Equal((account.Id, "Judy"), (user.Id, user.Name));
            Assert.DoesNotContain("correct horse", user.PasswordHash); // only the hash is stored
        }

        var restarted = Store(database); // a new backend process
        Assert.Equal(account.Id, (await restarted.ValidateAsync("Judy@EXAMPLE.com", "correct horse battery"))?.Id);
        Assert.Null(await restarted.ValidateAsync("judy@example.com", "wrong password"));
        Assert.Null(await restarted.ValidateAsync("nobody@example.com", "correct horse battery"));

        var updated = await restarted.UpdateProfileAsync(account.Id, "Judy G", "https://example.com/a.png");
        Assert.Equal("Judy G", (await Store(database).FindByIdAsync(account.Id))?.Name);
        Assert.Equal("https://example.com/a.png", updated?.AvatarUrl);
    }

    [Fact]
    public async Task TheDevelopmentAccountIsCreatedOnce()
    {
        await using var database = await TestDatabase.CreateAsync();
        var first = await Store(database).GetOrCreateDevelopmentAccountAsync();
        var second = await Store(database).GetOrCreateDevelopmentAccountAsync();
        Assert.Equal("hospital-rmf-development-account", first.Id);
        Assert.Equal(first.PasswordHash, second.PasswordHash);
        await using var db = database.CreateContext();
        Assert.Equal(1, await db.Users.CountAsync());
    }
}
