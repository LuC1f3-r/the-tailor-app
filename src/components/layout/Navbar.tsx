import { NavLink } from "react-router-dom";
import { LayoutDashboard, Users, Package, Settings } from "lucide-react";

const navItems = [
  { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { path: "/customers", label: "Customers", icon: Users },
  { path: "/orders", label: "Orders", icon: Package },
  { path: "/settings", label: "Settings", icon: Settings },
] as const;

export function Navbar() {
  return (
    <header className="h-16 bg-surface border-b border-border px-6 flex items-center justify-between">
      <NavLink to="/dashboard" className="flex items-center gap-2" aria-label="Darzi Home">
        <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-accent to-accent-dark flex items-center justify-center">
          <span className="text-accent-foreground font-bold text-[19px]">D</span>
        </div>
        <span className="text-text-darkest font-bold text-[19px]">Darzi</span>
      </NavLink>

      <nav className="flex items-center gap-1" aria-label="Main navigation">
        {navItems.map(({ path, label, icon: Icon }) => {
          return (
            <NavLink
              key={path}
              to={path}
              className={({ isActive: active }) =>
                `flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  active
                    ? "text-accent bg-accent-muted"
                    : "text-text-dark hover:text-text-primary hover:bg-surface-secondary"
                }`
              }
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              {label}
            </NavLink>
          );
        })}
      </nav>
    </header>
  );
}