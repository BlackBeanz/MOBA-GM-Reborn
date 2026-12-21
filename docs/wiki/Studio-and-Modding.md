# Studio and Modding

Studio is the companion browser editor for competition projects, schedules and roster/database configuration. Use the Studio link supplied with your build; compiled packages include Studio and an editor directory.

## Workflow
1. Export or duplicate an existing project and roster before editing.
2. Define regions, divisions, clubs and parent/academy relationships.
3. Configure the calendar and event qualification rules. Make sure each source event is completed before its dependents.
4. Add players with stable IDs, gamertags, roles, ratings, appropriate team IDs and contract data.
5. Validate the project and roster in Studio; export the result.
6. Import into a new test career and simulate through at least one season before trusting an extended run.

JSON is the interchange format. Use an exported file from the current build as a schema reference instead of mixing incompatible old examples. Preserve unknown fields when possible; avoid duplicate IDs or invalid team references. Use generated or licensed artwork and data. Do not bundle third-party logos or personal data without permission.

See the [developer guide](Developer-Guide.md) for validation commands.
