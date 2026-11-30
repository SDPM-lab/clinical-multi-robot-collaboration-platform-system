using Microsoft.EntityFrameworkCore;
using Npgsql;
using Server.Data;

namespace Server.Tests.Database;

// A throwaway PostgreSQL database for one test: created with all migrations
// applied, dropped on dispose. Uses the local server over the Unix socket as the
// current OS user (needs CREATEDB), never the developer's medisync database.
public sealed class TestDatabase : IAsyncDisposable
{
    private const string Server = "Host=/var/run/postgresql";
    public string Name { get; } = $"medisync_test_{Guid.NewGuid():N}";
    public string ConnectionString => $"{Server};Database={Name};Pooling=false";

    public static async Task<TestDatabase> CreateAsync()
    {
        var database = new TestDatabase();
        await using (var context = database.CreateContext())
            await context.Database.MigrateAsync();
        return database;
    }

    public MediSyncDbContext CreateContext() => new(new DbContextOptionsBuilder<MediSyncDbContext>()
        .UseNpgsql(ConnectionString).UseSnakeCaseNamingConvention().Options);

    public IDbContextFactory<MediSyncDbContext> Factory => new ContextFactory(this);

    private sealed class ContextFactory(TestDatabase database) : IDbContextFactory<MediSyncDbContext>
    {
        public MediSyncDbContext CreateDbContext() => database.CreateContext();
    }

    public async ValueTask DisposeAsync()
    {
        await using var connection = new NpgsqlConnection($"{Server};Database=postgres;Pooling=false");
        await connection.OpenAsync();
        await using var drop = new NpgsqlCommand($"DROP DATABASE IF EXISTS \"{Name}\" WITH (FORCE)", connection);
        await drop.ExecuteNonQueryAsync();
    }
}
