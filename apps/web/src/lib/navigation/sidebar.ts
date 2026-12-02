import Clock from '@lucide/svelte/icons/clock';
import UsersRound from '@lucide/svelte/icons/users-round';
import Shield from '@lucide/svelte/icons/shield';
import LayoutDashboard from '@lucide/svelte/icons/layout-dashboard';
import ScrollText from '@lucide/svelte/icons/scroll-text';
import ClipboardList from '@lucide/svelte/icons/clipboard-list';
import UserRoundGroup from '@lucide/svelte/icons/user-round-group';
import FolderUsers from '@lucide/svelte/icons/folder-users';

export const sidebarSections = [
	{
		title: 'Główne',
		items: [
			{
				title: 'Dyżury',
				href: '/duty' as const,
				icon: Clock
			},
			{
				title: 'Notatki interwencji',
				href: '/interventions' as const,
				icon: ClipboardList,
				requiresModule: 'interventions' as const
			},
			{
				title: 'Liczniki osób',
				href: '/counters' as const,
				icon: UsersRound,
				requiresModule: 'counters' as const
			},
			{
				title: 'Patrol',
				href: '/patrol' as const,
				icon: UserRoundGroup
			}
		]
	},
	{
		title: 'Narzędzia',
		items: [
			{
				title: 'Uczestnicy',
				href: '/uczestnicy' as const,
				icon: FolderUsers
			}
		]
	},
	{
		title: 'Dowodzenie',
		items: [
			{
				title: 'Dashboard',
				href: '/dashboard' as const,
				icon: LayoutDashboard,
				requiresRole: ['dowódca', 'admin'] as const
			},
			{
				title: 'Logi',
				href: '/logs' as const,
				icon: ScrollText,
				requiresRole: ['dowódca', 'admin'] as const
			}
		]
	},
	{
		title: 'Administracja',
		items: [
			{
				title: 'Admin',
				href: '/admin' as const,
				icon: Shield,
				requiresRole: ['dowódca', 'admin'] as const
			}
		]
	}
];
