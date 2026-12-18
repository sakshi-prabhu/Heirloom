import { NavLink, Outlet, Link } from 'react-router-dom'
import { BookOpen, Home, Mic, Soup } from 'lucide-react'
import { cx } from './ui'
import OfflineBanner from './OfflineBanner'

const nav = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/recipes', label: 'Recipes', icon: BookOpen },
  { to: '/talk', label: 'Talk', icon: Mic },
]

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5 font-display text-2xl font-semibold text-ink">
      <span aria-hidden className="size-10 rounded-xl bg-primary border-2 border-primary-edge text-on-primary grid place-items-center">
        <Soup className="size-6" />
      </span>
      Heirloom
    </Link>
  )
}

export default function AppShell() {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_1fr]">
      {/* Desktop / tablet-landscape sidebar */}
      <aside className="hidden lg:flex flex-col gap-8 p-6 bg-menu sticky top-0 h-dvh border-r-2 border-menu-edge">
        <Logo />
        <nav aria-label="Main" className="flex flex-col gap-1">
          {nav.map(({ to, label, icon: I, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cx('flex items-center gap-3 rounded-2xl px-4 min-h-12 font-semibold text-lg', isActive ? 'bg-primary-soft text-link' : 'text-ink hover:bg-sunk')
              }
            >
              <I className="size-6" /> {label}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Mobile top bar */}
      <header className="lg:hidden sticky top-0 z-20 bg-menu text-ink border-b-2 border-menu-edge px-4 py-3 flex items-center">
        <Logo />
      </header>

      <main className="px-4 sm:px-8 lg:px-12 py-6 lg:py-10 pb-32 lg:pb-12 max-w-6xl w-full">
        <OfflineBanner />
        <Outlet />
      </main>


      {/* Mobile bottom nav — thumb reach */}
      <nav
        aria-label="Main"
        className="lg:hidden fixed bottom-0 inset-x-0 z-20 bg-menu border-t border-line grid grid-cols-3 pb-[env(safe-area-inset-bottom)]"
      >
        {nav.map(({ to, label, icon: I, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cx('flex flex-col items-center justify-center gap-0.5 min-h-16 text-sm font-semibold border-t-4', isActive ? 'text-link border-link' : 'text-muted border-transparent')
            }
          >
            <I className="size-6" />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
