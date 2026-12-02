export function ownerCommand(name, description, execute) {
  return { name, aliases: [], category: 'Owner', description, permission: 'owner', execute };
}
