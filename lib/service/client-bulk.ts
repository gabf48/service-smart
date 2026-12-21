import { deleteClient } from './client-mutations';

export async function deleteClientsBulk(clientIds: string[]): Promise<void> {
  for (const clientId of clientIds) {
    try {
      await deleteClient(clientId);
    } catch (error) {
      console.error(`Failed to delete client ${clientId}:`, error);
    }
  }
}
