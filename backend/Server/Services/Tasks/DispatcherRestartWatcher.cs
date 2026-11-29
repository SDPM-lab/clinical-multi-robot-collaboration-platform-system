using System.Text.Json;

namespace Server.Services.Tasks;

// 定期讀取派工橋接器 /api/health 的 boot_id。模擬每次啟動都會產生新的 boot_id；
// 一旦變更，代表 PPO 與 RMF 已遺失先前的任務，交由 TaskService 退回待派遣。
// 最後看到的 boot_id 保存在 system_state，後端重啟後仍可比對，
// 因此後端停機期間發生的模擬重啟也能被發現。未設定資料庫時只保存在記憶體。
public sealed class DispatcherRestartWatcher(
    IServiceScopeFactory scopeFactory,
    IHttpClientFactory httpClientFactory,
    IConfiguration configuration,
    ILogger<DispatcherRestartWatcher> logger) : BackgroundService
{
    private static readonly TimeSpan PollInterval = TimeSpan.FromSeconds(5);
    internal const string BootIdKey = "dispatcher_boot_id";
    private string? _lastBootId;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var healthUrl = HealthUrl(configuration["TaskDispatch:Endpoint"]);
        if (healthUrl is null) return;

        var persistence = scopeFactory.CreateScope().ServiceProvider.GetRequiredService<TaskStore>().Persistence;
        _lastBootId = await persistence.GetStateAsync(BootIdKey, stoppingToken);
        using var timer = new PeriodicTimer(PollInterval);
        do
        {
            var bootId = await ReadBootIdAsync(healthUrl, stoppingToken);
            if (bootId is null) continue; // 模擬未啟動或尚未就緒，保留上一個 boot_id。
            if (_lastBootId is not null && bootId != _lastBootId)
            {
                using var scope = scopeFactory.CreateScope();
                var service = (TaskService)scope.ServiceProvider.GetRequiredService<ITaskService>();
                var (requeued, failed) = await service.RecoverAfterDispatcherRestartAsync(stoppingToken);
                logger.LogWarning(
                    "Task dispatcher restarted (boot {Previous} -> {Current}); requeued {Requeued} task(s), failed {Failed} interrupted task(s)",
                    _lastBootId, bootId, requeued, failed);
            }
            if (bootId != _lastBootId) await persistence.SetStateAsync(BootIdKey, bootId, stoppingToken);
            _lastBootId = bootId;
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    internal static Uri? HealthUrl(string? dispatchEndpoint)
    {
        if (!Uri.TryCreate(dispatchEndpoint, UriKind.Absolute, out var endpoint) || endpoint.Scheme is not ("http" or "https"))
            return null;
        return new Uri(endpoint, "/api/health");
    }

    private async Task<string?> ReadBootIdAsync(Uri healthUrl, CancellationToken cancellationToken)
    {
        try
        {
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeout.CancelAfter(TimeSpan.FromSeconds(3));
            var client = httpClientFactory.CreateClient();
            using var response = await client.GetAsync(healthUrl, timeout.Token);
            if (!response.IsSuccessStatusCode) return null;
            using var body = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync(timeout.Token), cancellationToken: timeout.Token);
            return body.RootElement.TryGetProperty("boot_id", out var bootId) && bootId.ValueKind == JsonValueKind.String
                ? bootId.GetString()
                : null;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException && !cancellationToken.IsCancellationRequested)
        {
            return null;
        }
    }
}
