using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Server.Data;

// 供 `dotnet ef` 建立 migration 時使用，不需啟動整個後端。
// 連線字串可由環境變數 ConnectionStrings__MediSync 覆寫。
public sealed class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<MediSyncDbContext>
{
    public MediSyncDbContext CreateDbContext(string[] args)
    {
        var connection = Environment.GetEnvironmentVariable("ConnectionStrings__MediSync")
            ?? "Host=/var/run/postgresql;Database=medisync";
        return new MediSyncDbContext(new DbContextOptionsBuilder<MediSyncDbContext>()
            .UseNpgsql(connection).UseSnakeCaseNamingConvention().Options);
    }
}
