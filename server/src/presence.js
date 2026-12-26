// Fans connected to this instance, and which other instances have fans
export const presence = { count: 0, remote: new Set() };
export const anyFans = () => presence.count > 0 || presence.remote.size > 0;