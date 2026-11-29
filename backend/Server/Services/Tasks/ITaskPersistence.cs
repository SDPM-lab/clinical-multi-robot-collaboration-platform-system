using Server.Models;

namespace Server.Services.Tasks;

// 任務的永久保存。TaskStore 在記憶體中保有所有任務供即時處理，
// 每次變更都透過這裡寫入資料庫；後端啟動時再從資料庫載回。
public interface ITaskPersistence
{
    // 是否真的連到資料庫（NullTaskPersistence 為 false）。
    bool IsDurable { get; }

    Task<IReadOnlyList<RobotTask>> LoadAllAsync(CancellationToken cancellationToken = default);

    // 新增或更新任務；狀態與資料庫中的不同（或是新任務）時，另記一筆 task_events。
    // source：api、ppo、rmf、system。地點不存在時擲出 ArgumentException。
    Task SaveAsync(RobotTask task, string source, CancellationToken cancellationToken = default);

    Task DeleteAsync(string taskId, CancellationToken cancellationToken = default);

    // 任務代碼流水號（T0001 的 1）。
    Task<long> NextTaskCodeNumberAsync(CancellationToken cancellationToken = default);

    Task<string?> GetStateAsync(string key, CancellationToken cancellationToken = default);
    Task SetStateAsync(string key, string value, CancellationToken cancellationToken = default);
}

// 未設定資料庫時使用（例如單元測試）：任務只存在記憶體，行為與過去相同。
public sealed class NullTaskPersistence : ITaskPersistence
{
    private long _taskSequence;
    private readonly Dictionary<string, string> _state = [];

    public bool IsDurable => false;
    public Task<IReadOnlyList<RobotTask>> LoadAllAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<RobotTask>>([]);
    public Task SaveAsync(RobotTask task, string source, CancellationToken cancellationToken = default) => Task.CompletedTask;
    public Task DeleteAsync(string taskId, CancellationToken cancellationToken = default) => Task.CompletedTask;
    public Task<long> NextTaskCodeNumberAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult(Interlocked.Increment(ref _taskSequence));
    public Task<string?> GetStateAsync(string key, CancellationToken cancellationToken = default)
    {
        lock (_state) return Task.FromResult(_state.TryGetValue(key, out var value) ? value : null);
    }
    public Task SetStateAsync(string key, string value, CancellationToken cancellationToken = default)
    {
        lock (_state) _state[key] = value;
        return Task.CompletedTask;
    }
}
