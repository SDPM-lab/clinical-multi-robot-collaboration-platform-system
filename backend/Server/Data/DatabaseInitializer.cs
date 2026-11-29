using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Server.Models;
using Server.Services.Auth;

namespace Server.Data;

// 資料庫初始化：套用尚未執行的 migration，並把 App_Data/accounts.json 的帳號匯入 users。
// 開發環境啟動時自動執行；也可用 `dotnet run --project Server -- --init-database` 單獨執行。
public static class DatabaseInitializer
{
    public static async Task InitializeAsync(IServiceProvider services, ILogger logger, CancellationToken cancellationToken = default)
    {
        using var scope = services.CreateScope();
        await using var db = await scope.ServiceProvider.GetRequiredService<IDbContextFactory<MediSyncDbContext>>()
            .CreateDbContextAsync(cancellationToken);
        var pending = (await db.Database.GetPendingMigrationsAsync(cancellationToken)).ToList();
        if (pending.Count > 0)
        {
            logger.LogInformation("Applying database migrations: {Migrations}", string.Join(", ", pending));
            await db.Database.MigrateAsync(cancellationToken);
        }
        var accountsPath = scope.ServiceProvider.GetRequiredService<AccountStore>().FilePath;
        var imported = await ImportAccountsAsync(db, accountsPath, cancellationToken);
        if (imported > 0) logger.LogInformation("Imported {Count} account(s) from {Path}", imported, accountsPath);
    }

    // 只新增資料庫裡還沒有的帳號（以 Id 或 email 判斷），可重複執行；不覆寫已存在的帳號。
    internal static async Task<int> ImportAccountsAsync(MediSyncDbContext db, string path, CancellationToken cancellationToken = default)
    {
        if (!File.Exists(path)) return 0;
        await using var stream = File.OpenRead(path);
        var accounts = await JsonSerializer.DeserializeAsync<List<UserAccount>>(stream, cancellationToken: cancellationToken) ?? [];
        var existingIds = await db.Users.Select(user => user.Id).ToListAsync(cancellationToken);
        var existingEmails = (await db.Users.Select(user => user.Email).ToListAsync(cancellationToken))
            .Select(email => email.ToLowerInvariant()).ToHashSet();
        var added = 0;
        foreach (var account in accounts)
        {
            if (string.IsNullOrWhiteSpace(account.Id) || existingIds.Contains(account.Id) ||
                !existingEmails.Add(account.Email.ToLowerInvariant())) continue;
            db.Users.Add(new UserRecord
            {
                Id = account.Id, Email = account.Email, Name = account.Name, PasswordHash = account.PasswordHash,
                AvatarUrl = account.AvatarUrl, CreatedAt = account.CreatedAt,
            });
            added++;
        }
        if (added > 0) await db.SaveChangesAsync(cancellationToken);
        return added;
    }
}
