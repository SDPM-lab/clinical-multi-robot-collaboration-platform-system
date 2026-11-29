using System.Security.Cryptography;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Server.Data;
using Server.Models;

namespace Server.Services.Auth;

// 帳號儲存：密碼只保存雜湊。設定資料庫時存在 users 資料表，
// 否則存在 App_Data/accounts.json（例如測試）。
public sealed class AccountStore
{
    private readonly string _path;
    // 帳號檔位置，供資料庫初始化時匯入舊帳號（Data/DatabaseInitializer）。
    internal string FilePath => _path;
    private readonly IAccountStorage _storage;
    private readonly SemaphoreSlim _gate = new(1, 1);
    private readonly PasswordHasher<UserAccount> _hasher = new();

    public AccountStore(IConfiguration configuration, IWebHostEnvironment environment,
        IDbContextFactory<MediSyncDbContext>? database = null)
    {
        _path = Path.Combine(configuration["Auth:DataDirectory"]
            ?? Path.Combine(environment.ContentRootPath, "App_Data"), "accounts.json");
        _storage = database is null ? new FileAccountStorage(_path) : new DatabaseAccountStorage(database);
    }

    public async Task<UserAccount?> FindByIdAsync(string id)
    {
        await _gate.WaitAsync();
        try { return await _storage.FindByIdAsync(id); }
        finally { _gate.Release(); }
    }

    public async Task<UserAccount?> RegisterAsync(string email, string name, string password)
    {
        await _gate.WaitAsync();
        try
        {
            email = NormalizeEmail(email);
            if (await _storage.FindByEmailAsync(email) is not null) return null;
            var account = new UserAccount(Guid.NewGuid().ToString(), email, name.Trim(), "", DateTimeOffset.UtcNow);
            account = account with { PasswordHash = _hasher.HashPassword(account, password) };
            await _storage.AddAsync(account);
            return account;
        }
        finally { _gate.Release(); }
    }

    public async Task<UserAccount?> ValidateAsync(string email, string password)
    {
        await _gate.WaitAsync();
        try
        {
            var account = await _storage.FindByEmailAsync(NormalizeEmail(email));
            // 未知帳號也做一次密碼驗證，避免快速回應直接透露帳號是否存在。
            var candidate = account ?? new UserAccount("", "", "", DummyHash, DateTimeOffset.MinValue);
            var result = _hasher.VerifyHashedPassword(candidate, candidate.PasswordHash, password);
            if (account is null || result == PasswordVerificationResult.Failed) return null;
            if (result == PasswordVerificationResult.SuccessRehashNeeded)
            {
                account = account with { PasswordHash = _hasher.HashPassword(account, password) };
                await _storage.UpdateAsync(account);
            }
            return account;
        }
        finally { _gate.Release(); }
    }

    public async Task<UserAccount> GetOrCreateDevelopmentAccountAsync()
    {
        const string id = "hospital-rmf-development-account";
        const string email = "developer@localhost.invalid";

        await _gate.WaitAsync();
        try
        {
            if (await _storage.FindByIdAsync(id) is { } existing) return existing;
            if (await _storage.FindByEmailAsync(email) is not null)
                throw new InvalidOperationException("The reserved development account email is already in use.");

            var account = new UserAccount(id, email, "Development User", "", DateTimeOffset.UtcNow);
            var randomPassword = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
            account = account with { PasswordHash = _hasher.HashPassword(account, randomPassword) };
            await _storage.AddAsync(account);
            return account;
        }
        finally { _gate.Release(); }
    }

    public async Task<UserAccount?> UpdateProfileAsync(string id, string name, string? avatarUrl)
    {
        await _gate.WaitAsync();
        try
        {
            if (await _storage.FindByIdAsync(id) is not { } account) return null;
            var updated = account with { Name = name.Trim(), AvatarUrl = avatarUrl };
            await _storage.UpdateAsync(updated);
            return updated;
        }
        finally { _gate.Release(); }
    }

    private static string NormalizeEmail(string email) => email.Trim().ToLowerInvariant();
    private static readonly string DummyHash = new PasswordHasher<UserAccount>().HashPassword(
        new UserAccount("", "", "", "", DateTimeOffset.MinValue), Guid.NewGuid().ToString());

    public static UserProfile Profile(UserAccount account) => new(account.Id, account.Email, account.Name, account.AvatarUrl);
}
