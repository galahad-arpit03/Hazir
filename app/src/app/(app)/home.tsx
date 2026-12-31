import { AdminHome } from '@/components/admin/home';
import { PlatformHome } from '@/components/platform-home';
import { forRoles } from '@/components/roles';
import { StudentHome } from '@/components/student-home';
import { WardenHome } from '@/components/warden/home';

export default forRoles({ student: StudentHome, warden: WardenHome, admin: AdminHome, platform: PlatformHome });
