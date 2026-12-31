/** Phone makers hide an extra switch that decides whether an app may run while closed. The names differ by model. */
export function brandHelp(brand: string): string | null {
  const b = brand.toLowerCase();
  if (/xiaomi|redmi|poco/.test(b)) return 'Settings > Apps > Manage apps > Hazir Trial: turn on Autostart, and set Battery saver to "No restrictions".';
  if (/vivo|iqoo/.test(b)) return 'Settings > Battery > Background power consumption: allow Hazir Trial. Also allow Autostart in the app’s permissions.';
  if (/oppo|realme|oneplus/.test(b)) return 'Settings > Apps > Hazir Trial > Battery usage: allow background activity and auto launch.';
  if (/samsung/.test(b)) return 'Settings > Battery > Background usage limits > Never sleeping apps: add Hazir Trial.';
  return null;
}
