using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TelegramBlock.Migrations
{
    /// <inheritdoc />
    public partial class GameplayV2 : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "BurnedRowsTotal",
                table: "GameSessions",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "HintsLeft",
                table: "GameSessions",
                type: "integer",
                nullable: false,
                defaultValue: 3);

            migrationBuilder.AddColumn<string>(
                name: "NextLayer",
                table: "GameSessions",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "Streak",
                table: "GameSessions",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "TurnNumber",
                table: "GameSessions",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "TurnsUntilLayer",
                table: "GameSessions",
                type: "integer",
                nullable: false,
                defaultValue: 3);

            migrationBuilder.AddColumn<string>(
                name: "PartOfSpeech",
                table: "Figures",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "Score",
                table: "BroadcastedLines",
                type: "integer",
                nullable: false,
                defaultValue: 0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "BurnedRowsTotal",
                table: "GameSessions");

            migrationBuilder.DropColumn(
                name: "HintsLeft",
                table: "GameSessions");

            migrationBuilder.DropColumn(
                name: "NextLayer",
                table: "GameSessions");

            migrationBuilder.DropColumn(
                name: "Streak",
                table: "GameSessions");

            migrationBuilder.DropColumn(
                name: "TurnNumber",
                table: "GameSessions");

            migrationBuilder.DropColumn(
                name: "TurnsUntilLayer",
                table: "GameSessions");

            migrationBuilder.DropColumn(
                name: "PartOfSpeech",
                table: "Figures");

            migrationBuilder.DropColumn(
                name: "Score",
                table: "BroadcastedLines");
        }
    }
}
