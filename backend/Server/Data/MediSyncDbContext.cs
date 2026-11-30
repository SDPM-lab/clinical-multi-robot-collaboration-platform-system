using Microsoft.EntityFrameworkCore;

namespace Server.Data;

// MediSync 的資料庫入口：描述每個類別對應哪張資料表、主鍵、關聯與限制。
// 資料表結構的變更一律透過 migration（Data/Migrations）套用。
public class MediSyncDbContext(DbContextOptions<MediSyncDbContext> options) : DbContext(options)
{
    // 狀態與類型以文字保存，並以 CHECK 限制可用的值（不使用 PostgreSQL enum，之後新增值較容易）。
    public static readonly string[] TaskStatuses = ["pending", "assigned", "running", "completed", "failed", "cancelled"];
    public static readonly string[] TaskTypes = ["waste_transport", "clothes_collection", "medication_delivery", "specimen_delivery", "ward_service"];
    public static readonly string[] TaskPriorities = ["low", "normal", "high", "emergency"];
    public static readonly string[] EventSources = ["api", "ppo", "rmf", "system"];
    public const string TaskCodeSequence = "task_code_seq";

    public DbSet<RobotRecord> Robots => Set<RobotRecord>();
    public DbSet<PlaceRecord> Places => Set<PlaceRecord>();
    public DbSet<TaskRecord> Tasks => Set<TaskRecord>();
    public DbSet<TaskCapabilityRecord> TaskCapabilities => Set<TaskCapabilityRecord>();
    public DbSet<TaskEventRecord> TaskEvents => Set<TaskEventRecord>();
    public DbSet<UserRecord> Users => Set<UserRecord>();
    public DbSet<SystemStateRecord> SystemState => Set<SystemStateRecord>();

    private static string OneOf(string column, IEnumerable<string> values) =>
        $"{column} IN ({string.Join(", ", values.Select(value => $"'{value}'"))})";

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.HasPostgresExtension("citext");
        model.HasSequence<long>(TaskCodeSequence);

        model.Entity<RobotRecord>(robot =>
        {
            robot.ToTable("robots");
            robot.HasKey(r => r.Id);
            robot.HasIndex(r => r.RosName).IsUnique();
            robot.HasData(SeedData.Robots);
        });

        model.Entity<PlaceRecord>(place =>
        {
            place.ToTable("places");
            place.HasKey(p => p.Id);
            place.HasData(SeedData.Places);
        });

        model.Entity<TaskRecord>(task =>
        {
            task.ToTable("tasks", table =>
            {
                table.HasCheckConstraint("ck_tasks_status", OneOf("status", TaskStatuses));
                table.HasCheckConstraint("ck_tasks_task_type", OneOf("task_type", TaskTypes));
                table.HasCheckConstraint("ck_tasks_priority", OneOf("priority", TaskPriorities));
            });
            task.HasKey(t => t.Id);
            task.HasIndex(t => t.TaskCode).IsUnique();
            task.HasIndex(t => t.Status);
            task.HasIndex(t => t.ScheduledAt);
            // 起點／終點／機器人被任務引用時不可刪除，避免歷史紀錄失去對應。
            task.HasOne(t => t.Source).WithMany().HasForeignKey(t => t.SourcePlaceId).OnDelete(DeleteBehavior.Restrict);
            task.HasOne(t => t.Destination).WithMany().HasForeignKey(t => t.DestinationPlaceId).OnDelete(DeleteBehavior.Restrict);
            task.HasOne(t => t.RequestedRobot).WithMany().HasForeignKey(t => t.RequestedRobotId).OnDelete(DeleteBehavior.Restrict);
            task.HasOne(t => t.AssignedRobot).WithMany().HasForeignKey(t => t.AssignedRobotId).OnDelete(DeleteBehavior.Restrict);
            task.HasMany(t => t.Capabilities).WithOne().HasForeignKey(c => c.TaskId).OnDelete(DeleteBehavior.Cascade);
            task.HasMany(t => t.Events).WithOne().HasForeignKey(e => e.TaskId).OnDelete(DeleteBehavior.Cascade);
        });

        model.Entity<TaskCapabilityRecord>(capability =>
        {
            capability.ToTable("task_capabilities", table =>
                table.HasCheckConstraint("ck_task_capabilities_capability", OneOf("capability", TaskTypes)));
            capability.HasKey(c => new { c.TaskId, c.Capability });
        });

        model.Entity<TaskEventRecord>(taskEvent =>
        {
            taskEvent.ToTable("task_events", table =>
            {
                table.HasCheckConstraint("ck_task_events_status", OneOf("status", TaskStatuses));
                table.HasCheckConstraint("ck_task_events_source", OneOf("source", EventSources));
            });
            taskEvent.HasKey(e => e.Id);
            taskEvent.HasIndex(e => new { e.TaskId, e.OccurredAt });
            taskEvent.HasOne<RobotRecord>().WithMany().HasForeignKey(e => e.RobotId).OnDelete(DeleteBehavior.Restrict);
        });

        model.Entity<UserRecord>(user =>
        {
            user.ToTable("users");
            user.HasKey(u => u.Id);
            user.Property(u => u.Email).HasColumnType("citext");
            user.HasIndex(u => u.Email).IsUnique();
        });

        model.Entity<SystemStateRecord>(state =>
        {
            state.ToTable("system_state");
            state.HasKey(s => s.Key);
        });
    }
}
