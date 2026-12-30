/**
 * Service Smart - Bulk client delete
 *
 * NOTE: every failure is recorded and returned instead of being swallowed.
 * The old implementation caught each error and still resolved successfully, so
 * the UI removed clients optimistically and reported success while the rows
 * were still in the database -- after a refresh they reappeared.
 */

import { deleteClient } from './client-mutations';

export interface BulkDeleteResult {
  deleted: string[];
  failed: Array<{ id: string; error: string }>;
}

export async function deleteClientsBulk(clientIds: string[]): Promise<BulkDeleteResult> {
  const deleted: string[] = [];
  const failed: Array<{ id: string; error: string }> = [];

  for (const clientId of clientIds) {
    try {
      await deleteClient(clientId);
      deleted.push(clientId);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`Failed to delete client ${clientId}:`, message);
      failed.push({ id: clientId, error: message });
    }
  }

  return { deleted, failed };
}
