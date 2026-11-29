using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Server.Data.Migrations
{
    /// <inheritdoc />
    public partial class InitialSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterDatabase()
                .Annotation("Npgsql:PostgresExtension:citext", ",,");

            migrationBuilder.CreateSequence(
                name: "task_code_seq");

            migrationBuilder.CreateTable(
                name: "places",
                columns: table => new
                {
                    id = table.Column<string>(type: "text", nullable: false),
                    name = table.Column<string>(type: "text", nullable: false),
                    type = table.Column<string>(type: "text", nullable: false),
                    level_name = table.Column<string>(type: "text", nullable: false),
                    sort_index = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_places", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "robots",
                columns: table => new
                {
                    id = table.Column<string>(type: "text", nullable: false),
                    ros_name = table.Column<string>(type: "text", nullable: false),
                    name = table.Column<string>(type: "text", nullable: false),
                    robot_type = table.Column<string>(type: "text", nullable: false),
                    model = table.Column<string>(type: "text", nullable: false),
                    manufacturer = table.Column<string>(type: "text", nullable: false),
                    description_package = table.Column<string>(type: "text", nullable: false),
                    level_name = table.Column<string>(type: "text", nullable: false),
                    capabilities = table.Column<List<string>>(type: "text[]", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_robots", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "system_state",
                columns: table => new
                {
                    key = table.Column<string>(type: "text", nullable: false),
                    value = table.Column<string>(type: "text", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_system_state", x => x.key);
                });

            migrationBuilder.CreateTable(
                name: "users",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    email = table.Column<string>(type: "citext", nullable: false),
                    name = table.Column<string>(type: "text", nullable: false),
                    password_hash = table.Column<string>(type: "text", nullable: false),
                    avatar_url = table.Column<string>(type: "text", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_users", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "tasks",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    task_code = table.Column<string>(type: "text", nullable: false),
                    task_type = table.Column<string>(type: "text", nullable: false),
                    source_place_id = table.Column<string>(type: "text", nullable: false),
                    destination_place_id = table.Column<string>(type: "text", nullable: false),
                    priority = table.Column<string>(type: "text", nullable: false),
                    status = table.Column<string>(type: "text", nullable: false),
                    requested_robot_id = table.Column<string>(type: "text", nullable: true),
                    assigned_robot_id = table.Column<string>(type: "text", nullable: true),
                    dispatched = table.Column<bool>(type: "boolean", nullable: false),
                    is_simulated = table.Column<bool>(type: "boolean", nullable: false),
                    simulation_queued_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    simulation_robot_id = table.Column<string>(type: "text", nullable: true),
                    scheduled_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    started_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    finished_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    start_x = table.Column<double>(type: "double precision", nullable: true),
                    start_y = table.Column<double>(type: "double precision", nullable: true),
                    note = table.Column<string>(type: "text", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_tasks", x => x.id);
                    table.CheckConstraint("ck_tasks_priority", "priority IN ('low', 'normal', 'high', 'emergency')");
                    table.CheckConstraint("ck_tasks_status", "status IN ('pending', 'assigned', 'running', 'completed', 'failed', 'cancelled')");
                    table.CheckConstraint("ck_tasks_task_type", "task_type IN ('waste_transport', 'clothes_collection', 'medication_delivery', 'specimen_delivery', 'ward_service')");
                    table.ForeignKey(
                        name: "fk_tasks_places_destination_place_id",
                        column: x => x.destination_place_id,
                        principalTable: "places",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_tasks_places_source_place_id",
                        column: x => x.source_place_id,
                        principalTable: "places",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_tasks_robots_assigned_robot_id",
                        column: x => x.assigned_robot_id,
                        principalTable: "robots",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_tasks_robots_requested_robot_id",
                        column: x => x.requested_robot_id,
                        principalTable: "robots",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "task_capabilities",
                columns: table => new
                {
                    task_id = table.Column<Guid>(type: "uuid", nullable: false),
                    capability = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_task_capabilities", x => new { x.task_id, x.capability });
                    table.CheckConstraint("ck_task_capabilities_capability", "capability IN ('waste_transport', 'clothes_collection', 'medication_delivery', 'specimen_delivery', 'ward_service')");
                    table.ForeignKey(
                        name: "fk_task_capabilities_tasks_task_id",
                        column: x => x.task_id,
                        principalTable: "tasks",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "task_events",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    task_id = table.Column<Guid>(type: "uuid", nullable: false),
                    status = table.Column<string>(type: "text", nullable: false),
                    robot_id = table.Column<string>(type: "text", nullable: true),
                    source = table.Column<string>(type: "text", nullable: false),
                    occurred_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_task_events", x => x.id);
                    table.CheckConstraint("ck_task_events_source", "source IN ('api', 'ppo', 'rmf', 'system')");
                    table.CheckConstraint("ck_task_events_status", "status IN ('pending', 'assigned', 'running', 'completed', 'failed', 'cancelled')");
                    table.ForeignKey(
                        name: "fk_task_events_robots_robot_id",
                        column: x => x.robot_id,
                        principalTable: "robots",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_task_events_tasks_task_id",
                        column: x => x.task_id,
                        principalTable: "tasks",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_robots_ros_name",
                table: "robots",
                column: "ros_name",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_task_events_robot_id",
                table: "task_events",
                column: "robot_id");

            migrationBuilder.CreateIndex(
                name: "ix_task_events_task_id_occurred_at",
                table: "task_events",
                columns: new[] { "task_id", "occurred_at" });

            migrationBuilder.CreateIndex(
                name: "ix_tasks_assigned_robot_id",
                table: "tasks",
                column: "assigned_robot_id");

            migrationBuilder.CreateIndex(
                name: "ix_tasks_destination_place_id",
                table: "tasks",
                column: "destination_place_id");

            migrationBuilder.CreateIndex(
                name: "ix_tasks_requested_robot_id",
                table: "tasks",
                column: "requested_robot_id");

            migrationBuilder.CreateIndex(
                name: "ix_tasks_scheduled_at",
                table: "tasks",
                column: "scheduled_at");

            migrationBuilder.CreateIndex(
                name: "ix_tasks_source_place_id",
                table: "tasks",
                column: "source_place_id");

            migrationBuilder.CreateIndex(
                name: "ix_tasks_status",
                table: "tasks",
                column: "status");

            migrationBuilder.CreateIndex(
                name: "ix_tasks_task_code",
                table: "tasks",
                column: "task_code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_users_email",
                table: "users",
                column: "email",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "system_state");

            migrationBuilder.DropTable(
                name: "task_capabilities");

            migrationBuilder.DropTable(
                name: "task_events");

            migrationBuilder.DropTable(
                name: "users");

            migrationBuilder.DropTable(
                name: "tasks");

            migrationBuilder.DropTable(
                name: "places");

            migrationBuilder.DropTable(
                name: "robots");

            migrationBuilder.DropSequence(
                name: "task_code_seq");
        }
    }
}
