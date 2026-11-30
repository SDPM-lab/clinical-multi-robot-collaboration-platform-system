using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace Server.Data.Migrations
{
    /// <inheritdoc />
    public partial class SeedReferenceData : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                table: "places",
                columns: new[] { "id", "level_name", "name", "sort_index", "type" },
                values: new object[,]
                {
                    { "blood_draw", "L1", "抽血區", 7, "department" },
                    { "charging_station_2", "L1", "充電站 B", 0, "charging" },
                    { "clothes_return_2", "L1", "衣物回收區", 13, "return_point" },
                    { "consult_1_2", "L1", "門診 1 室", 3, "clinic" },
                    { "consult_2_2", "L1", "門診 2 室", 4, "clinic" },
                    { "consult_3_2", "L1", "門診 3 室", 5, "clinic" },
                    { "ecg_2", "L1", "心電圖室", 10, "department" },
                    { "lab", "L1", "檢驗室", 15, "department" },
                    { "nurse_station", "L1", "護理站", 6, "station" },
                    { "pharmacy", "L1", "藥局", 14, "department" },
                    { "therapy_room", "L1", "治療室", 11, "department" },
                    { "ultrasound_2", "L1", "超音波室", 9, "department" },
                    { "ward_a_2", "L1", "病房 A", 1, "ward" },
                    { "ward_b_2", "L1", "病房 B", 2, "ward" },
                    { "waste_return_2", "L1", "廢棄物回收區", 12, "return_point" },
                    { "x-ray", "L1", "X 光室", 8, "department" }
                });

            migrationBuilder.InsertData(
                table: "robots",
                columns: new[] { "id", "capabilities", "description_package", "level_name", "manufacturer", "model", "name", "robot_type", "ros_name" },
                values: new object[,]
                {
                    { "C01", new List<string> { "waste_transport", "clothes_collection" }, "agibot_g1_description", "L1", "Agibot", "agibot_g1", "C01", "clean", "hospital_robot_1" },
                    { "C02", new List<string> { "waste_transport", "clothes_collection" }, "agibot_g1_description", "L1", "Agibot", "agibot_g1", "C02", "clean", "hospital_robot_2" },
                    { "M01", new List<string> { "specimen_delivery", "medication_delivery" }, "agibot_g1_description", "L1", "Agibot", "agibot_g1", "M01", "medical", "hospital_robot_3" },
                    { "M02", new List<string> { "specimen_delivery", "medication_delivery" }, "agibot_g1_description", "L1", "Agibot", "agibot_g1", "M02", "medical", "hospital_robot_4" },
                    { "W01", new List<string> { "medication_delivery", "ward_service" }, "agibot_g1_description", "L1", "Agibot", "agibot_g1", "W01", "ward", "hospital_robot_5" },
                    { "W02", new List<string> { "medication_delivery", "ward_service" }, "agibot_g1_description", "L1", "Agibot", "agibot_g1", "W02", "ward", "hospital_robot_6" },
                    { "W03", new List<string> { "medication_delivery", "ward_service" }, "agibot_g1_description", "L1", "Agibot", "agibot_g1", "W03", "ward", "hospital_robot_7" }
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "places",
                keyColumn: "id",
                keyValue: "blood_draw");

            migrationBuilder.DeleteData(
                table: "places",
                keyColumn: "id",
                keyValue: "charging_station_2");

            migrationBuilder.DeleteData(
                table: "places",
                keyColumn: "id",
                keyValue: "clothes_return_2");

            migrationBuilder.DeleteData(
                table: "places",
                keyColumn: "id",
                keyValue: "consult_1_2");

            migrationBuilder.DeleteData(
                table: "places",
                keyColumn: "id",
                keyValue: "consult_2_2");

            migrationBuilder.DeleteData(
                table: "places",
                keyColumn: "id",
                keyValue: "consult_3_2");

            migrationBuilder.DeleteData(
                table: "places",
                keyColumn: "id",
                keyValue: "ecg_2");

            migrationBuilder.DeleteData(
                table: "places",
                keyColumn: "id",
                keyValue: "lab");

            migrationBuilder.DeleteData(
                table: "places",
                keyColumn: "id",
                keyValue: "nurse_station");

            migrationBuilder.DeleteData(
                table: "places",
                keyColumn: "id",
                keyValue: "pharmacy");

            migrationBuilder.DeleteData(
                table: "places",
                keyColumn: "id",
                keyValue: "therapy_room");

            migrationBuilder.DeleteData(
                table: "places",
                keyColumn: "id",
                keyValue: "ultrasound_2");

            migrationBuilder.DeleteData(
                table: "places",
                keyColumn: "id",
                keyValue: "ward_a_2");

            migrationBuilder.DeleteData(
                table: "places",
                keyColumn: "id",
                keyValue: "ward_b_2");

            migrationBuilder.DeleteData(
                table: "places",
                keyColumn: "id",
                keyValue: "waste_return_2");

            migrationBuilder.DeleteData(
                table: "places",
                keyColumn: "id",
                keyValue: "x-ray");

            migrationBuilder.DeleteData(
                table: "robots",
                keyColumn: "id",
                keyValue: "C01");

            migrationBuilder.DeleteData(
                table: "robots",
                keyColumn: "id",
                keyValue: "C02");

            migrationBuilder.DeleteData(
                table: "robots",
                keyColumn: "id",
                keyValue: "M01");

            migrationBuilder.DeleteData(
                table: "robots",
                keyColumn: "id",
                keyValue: "M02");

            migrationBuilder.DeleteData(
                table: "robots",
                keyColumn: "id",
                keyValue: "W01");

            migrationBuilder.DeleteData(
                table: "robots",
                keyColumn: "id",
                keyValue: "W02");

            migrationBuilder.DeleteData(
                table: "robots",
                keyColumn: "id",
                keyValue: "W03");
        }
    }
}
