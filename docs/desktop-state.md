# Desktop state ownership

Give each kind of data one typed owner per connection. Keep its reads, writes, persistence and refresh policy together. Independent domains can use similar code. Share a helper only when it removes a second way to manage the same data.

## Example — Cloud provider accounts

`happyAgentClient.ts` wires one `happyAgentCloudProvidersStore` into the editor, model picker and usage meters. The provider store loads the list when first watched and refreshes it on relevant events. Only an open editor needs permissions and sign-in options. The picker derives choices from the current list and its model catalog. Usage owns the readings for those accounts. Neither consumer needs a second account request or retry timer.

## Applying the pattern

- Expose a snapshot and a narrow subscription. Keep a stable reference for unchanged rows. Subscribe before starting the first read and release the subscription with the consumer.
- Apply a write and its event through the same owner. Keep the last good snapshot while refreshing. Ignore a late answer when a newer version has landed.
- When an optional read is slow, let the rest of the surface open. Retry transient failures in the owner. Show a permanent refusal where the user can act on it. Preserve unsent edits.
- Batch independent reads when it saves a round trip. Prefer flat collections linked by ID in new payloads. Split existing nested responses at the boundary and let each owner adopt its rows.
