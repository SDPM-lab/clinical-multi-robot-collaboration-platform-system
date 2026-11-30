using System.Collections.Concurrent;
using System.Diagnostics.CodeAnalysis;
using Server.Models;

namespace Server.Services.Tasks;

// 在 Program.cs 註冊為單例，供任務服務與背景排程共用。
// 記憶體中保有所有任務供即時處理；每次變更由 TaskService 呼叫 PersistAsync 寫入資料庫，
// 後端啟動時以 LoadAsync 從資料庫載回。未設定資料庫時（NullTaskPersistence）只存在記憶體。
public sealed class TaskStore : IDisposable  // sealed：其他類別不能繼承 TaskStore
{
    private readonly ITaskPersistence _persistence;
    private readonly ILogger<TaskStore>? _logger;

    public TaskStore() : this(new NullTaskPersistence()) { }

    public TaskStore(ITaskPersistence persistence, ILogger<TaskStore>? logger = null)
    {
        _persistence = persistence;
        _logger = logger;
    }

    internal ITaskPersistence Persistence => _persistence;

    // 以內部任務 ID 為索引，儲存 RobotTask 任務物件。
    private readonly ConcurrentDictionary<string, RobotTask> _tasks = new(); //readonly：這個欄位初始化後不能改指向另一個字典，但可以修改字典裡的內容

    // TaskService 透過此鎖，避免派送時同時修改或刪除任務。
    internal SemaphoreSlim DispatchGate { get; } = new(1, 1);

    // 取得目前所有任務物件的清單。
    public List<RobotTask> GetAll()
    {
        return _tasks.Values.ToList();
    }

    // 查詢 ID 是否存在，並透過 out 參數提供對應的任務物件。
    public bool TryGet(string id, [NotNullWhen(true)] out RobotTask? task)
    {
        return _tasks.TryGetValue(id, out task);
    }

    // 使用任務的內部 ID 作為字典索引，保存任務物件。
    public void Add(RobotTask task)
    {
        _tasks[task.Id] = task;
    }

    // 依任務 ID 移除資料；移除成功回傳 true，找不到該 ID 則回傳 false。
    public bool Remove(string id)
    {
        return _tasks.TryRemove(id, out _);
    }

    // 產生 T0001 等代碼。資料庫的流水號在重啟後也不會重複。
    public async Task<string> NextTaskCodeAsync(CancellationToken cancellationToken = default)
    {
        return $"T{await _persistence.NextTaskCodeNumberAsync(cancellationToken):D4}";
    }

    // 新任務寫入資料庫；失敗（例如地點不存在）時擲出，呼叫端不應將任務加入記憶體。
    public Task InsertAsync(RobotTask task, string source, CancellationToken cancellationToken = default) =>
        _persistence.SaveAsync(task, source, cancellationToken);

    // 已存在任務的變更寫入資料庫。記憶體中的任務已更新，寫入失敗只記錄錯誤，
    // 下一次變更會再寫入完整狀態。
    public async Task PersistAsync(RobotTask task, string source, CancellationToken cancellationToken = default)
    {
        try { await _persistence.SaveAsync(task, source, cancellationToken); }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger?.LogError(ex, "Failed to save task {TaskId} ({TaskCode}) to the database", task.Id, task.TaskCode);
        }
    }

    public async Task<bool> RemoveAsync(string id, CancellationToken cancellationToken = default)
    {
        if (!Remove(id)) return false;
        await _persistence.DeleteAsync(id, cancellationToken);
        return true;
    }

    // 後端啟動時從資料庫載回所有任務。
    public async Task<int> LoadAsync(CancellationToken cancellationToken = default)
    {
        var tasks = await _persistence.LoadAllAsync(cancellationToken);
        foreach (var task in tasks) Add(task);
        return tasks.Count;
    }

    // 應用程式釋放此儲存服務時，一併釋放同步鎖資源。
    public void Dispose()
    {
        DispatchGate.Dispose();
    }
}
