using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Server.Data.Migrations
{
    /// <inheritdoc />
    public partial class UserIdAsText : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "id",
                table: "users",
                type: "text",
                nullable: false,
                oldClrType: typeof(Guid),
                oldType: "uuid");

            migrationBuilder.UpdateData(
                table: "robots",
                keyColumn: "id",
                keyValue: "C01",
                column: "capabilities",
                value: new List<string> { "waste_transport", "clothes_collection" });

            migrationBuilder.UpdateData(
                table: "robots",
                keyColumn: "id",
                keyValue: "C02",
                column: "capabilities",
                value: new List<string> { "waste_transport", "clothes_collection" });

            migrationBuilder.UpdateData(
                table: "robots",
                keyColumn: "id",
                keyValue: "M01",
                column: "capabilities",
                value: new List<string> { "specimen_delivery", "medication_delivery" });

            migrationBuilder.UpdateData(
                table: "robots",
                keyColumn: "id",
                keyValue: "M02",
                column: "capabilities",
                value: new List<string> { "specimen_delivery", "medication_delivery" });

            migrationBuilder.UpdateData(
                table: "robots",
                keyColumn: "id",
                keyValue: "W01",
                column: "capabilities",
                value: new List<string> { "medication_delivery", "ward_service" });

            migrationBuilder.UpdateData(
                table: "robots",
                keyColumn: "id",
                keyValue: "W02",
                column: "capabilities",
                value: new List<string> { "medication_delivery", "ward_service" });

            migrationBuilder.UpdateData(
                table: "robots",
                keyColumn: "id",
                keyValue: "W03",
                column: "capabilities",
                value: new List<string> { "medication_delivery", "ward_service" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<Guid>(
                name: "id",
                table: "users",
                type: "uuid",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "text");

            migrationBuilder.UpdateData(
                table: "robots",
                keyColumn: "id",
                keyValue: "C01",
                column: "capabilities",
                value: new List<string> { "waste_transport", "clothes_collection" });

            migrationBuilder.UpdateData(
                table: "robots",
                keyColumn: "id",
                keyValue: "C02",
                column: "capabilities",
                value: new List<string> { "waste_transport", "clothes_collection" });

            migrationBuilder.UpdateData(
                table: "robots",
                keyColumn: "id",
                keyValue: "M01",
                column: "capabilities",
                value: new List<string> { "specimen_delivery", "medication_delivery" });

            migrationBuilder.UpdateData(
                table: "robots",
                keyColumn: "id",
                keyValue: "M02",
                column: "capabilities",
                value: new List<string> { "specimen_delivery", "medication_delivery" });

            migrationBuilder.UpdateData(
                table: "robots",
                keyColumn: "id",
                keyValue: "W01",
                column: "capabilities",
                value: new List<string> { "medication_delivery", "ward_service" });

            migrationBuilder.UpdateData(
                table: "robots",
                keyColumn: "id",
                keyValue: "W02",
                column: "capabilities",
                value: new List<string> { "medication_delivery", "ward_service" });

            migrationBuilder.UpdateData(
                table: "robots",
                keyColumn: "id",
                keyValue: "W03",
                column: "capabilities",
                value: new List<string> { "medication_delivery", "ward_service" });
        }
    }
}
