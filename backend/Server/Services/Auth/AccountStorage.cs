using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Server.Data;
using Server.Models;

namespace Server.Services.Auth;

// AccountStore 讀寫帳號的地方。呼叫端已持有 AccountStore 的鎖，這裡不需另外同步。
// email 皆已正規化為小寫。
internal interface IAccountStorage
{
    Task<UserAccount?> FindByIdAsync(string id);
    Task<UserAccount?> FindByEmailAsync(string email);
    Task AddAsync(UserAccount account);
    Task UpdateAsync(UserAccount account);
}

// users 資料表。
internal sealed class DatabaseAccountStorage(IDbContextFactory<MediSyncDbContext> contextFactory) : IAccountStorage
{
    public async Task<UserAccount?> FindByIdAsync(string id)
    {
        await using var db = await contextFactory.CreateDbContextAsync();
        return ToAccount(await db.Users.AsNoTracking().SingleOrDefaultAsync(user => user.Id == id));
    }

    public async Task<UserAccount?> FindByEmailAsync(string email)
    {
        await using var db = await contextFactory.CreateDbContextAsync();
        // email 欄位為 citext，比較不分大小寫。
        return ToAccount(await db.Users.AsNoTracking().SingleOrDefaultAsync(user => user.Email == email));
    }

    public async Task AddAsync(UserAccount account)
    {
        await using var db = await contextFactory.CreateDbContextAsync();
        db.Users.Add(new UserRecord
        {
            Id = account.Id, Email = account.Email, Name = account.Name, PasswordHash = account.PasswordHash,
            AvatarUrl = account.AvatarUrl, CreatedAt = account.CreatedAt.ToUniversalTime(),
        });
        await db.SaveChangesAsync();
    }

    public async Task UpdateAsync(UserAccount account)
    {
        await using var db = await contextFactory.CreateDbContextAsync();
        var user = await db.Users.SingleAsync(entry => entry.Id == account.Id);
        user.Name = account.Name;
        user.AvatarUrl = account.AvatarUrl;
        user.PasswordHash = account.PasswordHash;
        await db.SaveChangesAsync();
    }

    private static UserAccount? ToAccount(UserRecord? user) => user is null ? null
        : new UserAccount(user.Id, user.Email, user.Name, user.PasswordHash, user.CreatedAt, user.AvatarUrl);
}

// App_Data/accounts.json：寫入成功後才更新記憶體，並以暫存檔取代避免寫到一半。
internal sealed class FileAccountStorage(string path) : IAccountStorage
{
    private List<UserAccount>? _accounts;

    public async Task<UserAccount?> FindByIdAsync(string id) => (await ReadAsync()).Find(account => account.Id == id);
    public async Task<UserAccount?> FindByEmailAsync(string email) => (await ReadAsync()).Find(account => account.Email == email);
    public async Task AddAsync(UserAccount account) => await SaveAsync([.. await ReadAsync(), account]);
    public async Task UpdateAsync(UserAccount account) =>
        await SaveAsync((await ReadAsync()).Select(item => item.Id == account.Id ? account : item).ToList());

    private async Task<List<UserAccount>> ReadAsync()
    {
        if (_accounts is not null) return _accounts;
        if (!File.Exists(path)) return _accounts = [];
        await using var stream = File.OpenRead(path);
        return _accounts = await JsonSerializer.DeserializeAsync<List<UserAccount>>(stream)
            ?? throw new InvalidDataException("Account storage is invalid.");
    }

    private async Task SaveAsync(List<UserAccount> accounts)
    {
        var directory = Path.GetDirectoryName(path)!;
        Directory.CreateDirectory(directory);
        if (!OperatingSystem.IsWindows()) File.SetUnixFileMode(directory, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);
        var temporary = path + ".tmp";
        try
        {
            await using (var stream = new FileStream(temporary, FileMode.Create, FileAccess.Write, FileShare.None))
            {
                if (!OperatingSystem.IsWindows()) File.SetUnixFileMode(temporary, UnixFileMode.UserRead | UnixFileMode.UserWrite);
                await JsonSerializer.SerializeAsync(stream, accounts);
                await stream.FlushAsync();
            }
            File.Move(temporary, path, overwrite: true);
            _accounts = accounts;
        }
        finally { if (File.Exists(temporary)) File.Delete(temporary); }
    }
}
