import { type PropsWithChildren, useState } from "react"
import type * as React from "react"
import { createRootRoute, Link, Outlet } from "@tanstack/react-router"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useSession, signOut } from "@/lib/auth"

export const rootRoute = createRootRoute({
    component: () => (
        <Layout>
            <Outlet />
        </Layout>
    ),
})

// Navigation links for authenticated users
const authenticatedNavLinks = [
    { to: "/pantry", label: "Pantry" },
] as const

// Links shown when not authenticated
const guestAuthLinks = [
    { to: "/login", label: "Login" },
    { to: "/register", label: "Register" },
] as const

// Header Component
const Header: React.FC<{
    onMenuToggle: () => void
    isMenuOpen: boolean
    isAuthenticated: boolean
    isLoading: boolean
    onSignOut: () => void
}> = ({ onMenuToggle, isMenuOpen, isAuthenticated, isLoading, onSignOut }) => {
    return (
        <header className="sticky top-0 z-50 w-full border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
            <div className="container mx-auto flex h-16 items-center justify-between px-4">
                {/* Logo */}
                <Link
                    to="/"
                    className="flex items-center gap-3 transition-opacity hover:opacity-80"
                >
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary shadow-md">
                        <span className="text-xl font-bold text-primary-foreground">B</span>
                    </div>
                    <span className="hidden text-xl font-bold text-card-foreground sm:inline-block">
                        Brennog
                    </span>
                </Link>

                {/* Desktop Navigation - Only show when authenticated */}
                {isAuthenticated && (
                    <nav className="hidden items-center gap-1 md:flex">
                        {authenticatedNavLinks.map((link) => (
                            <Link
                                key={link.to}
                                to={link.to}
                                className="rounded-md px-4 py-2 text-sm font-medium text-card-foreground transition-colors hover:bg-muted hover:text-foreground"
                            >
                                {link.label}
                            </Link>
                        ))}
                    </nav>
                )}

                {/* Desktop Auth Section */}
                <div className="hidden items-center gap-2 md:flex">
                    {isLoading ? (
                        <span className="text-sm text-muted-foreground">Loading...</span>
                    ) : isAuthenticated ? (
                        <Button variant="outline" size="sm" onPress={onSignOut}>
                            Sign Out
                        </Button>
                    ) : (
                        <>
                            <Link to="/login">
                                <Button variant="ghost" size="sm">
                                    Login
                                </Button>
                            </Link>
                            <Link to="/register">
                                <Button size="sm">Register</Button>
                            </Link>
                        </>
                    )}
                </div>

                {/* Mobile Menu Button */}
                <Button
                    variant="ghost"
                    size="icon"
                    className="md:hidden"
                    onPress={onMenuToggle}
                    aria-label={isMenuOpen ? "Close menu" : "Open menu"}
                    aria-expanded={isMenuOpen}
                >
                    <div className="flex flex-col gap-1.5">
                        <span
                            className={cn(
                                "block h-0.5 w-5 bg-card-foreground transition-all duration-300",
                                isMenuOpen && "translate-y-2 rotate-45"
                            )}
                        />
                        <span
                            className={cn(
                                "block h-0.5 w-5 bg-card-foreground transition-all duration-300",
                                isMenuOpen && "opacity-0"
                            )}
                        />
                        <span
                            className={cn(
                                "block h-0.5 w-5 bg-card-foreground transition-all duration-300",
                                isMenuOpen && "-translate-y-2 -rotate-45"
                            )}
                        />
                    </div>
                </Button>
            </div>
        </header>
    )
}

// Mobile Navigation Drawer
const MobileNav: React.FC<{
    isOpen: boolean
    onClose: () => void
    isAuthenticated: boolean
    isLoading: boolean
    onSignOut: () => void
}> = ({ isOpen, onClose, isAuthenticated, isLoading, onSignOut }) => {
    return (
        <>
            {/* Backdrop */}
            <div
                className={cn(
                    "fixed inset-0 z-40 bg-foreground/20 backdrop-blur-sm transition-opacity duration-300 md:hidden",
                    isOpen ? "opacity-100" : "pointer-events-none opacity-0"
                )}
                onClick={onClose}
                aria-hidden="true"
            />

            {/* Drawer */}
            <nav
                className={cn(
                    "fixed right-0 top-16 z-40 h-[calc(100vh-4rem)] w-72 border-l border-border bg-card shadow-xl transition-transform duration-300 ease-in-out md:hidden",
                    isOpen ? "translate-x-0" : "translate-x-full"
                )}
                aria-label="Mobile navigation"
            >
                <div className="flex flex-col gap-2 p-6">
                    {isLoading ? (
                        <p className="px-3 text-muted-foreground">Loading...</p>
                    ) : isAuthenticated ? (
                        <>
                            {/* Nav Links - Only for authenticated users */}
                            <div className="space-y-1">
                                <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Navigation
                                </p>
                                {authenticatedNavLinks.map((link) => (
                                    <Link
                                        key={link.to}
                                        to={link.to}
                                        onClick={onClose}
                                        className="flex items-center rounded-lg px-3 py-3 text-base font-medium text-card-foreground transition-colors hover:bg-muted"
                                    >
                                        {link.label}
                                    </Link>
                                ))}
                            </div>

                            {/* Divider */}
                            <div className="my-4 h-px bg-border" />

                            {/* Sign Out */}
                            <div className="space-y-1">
                                <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Account
                                </p>
                                <Button
                                    variant="outline"
                                    className="w-full justify-start"
                                    onPress={() => {
                                        onSignOut()
                                        onClose()
                                    }}
                                >
                                    Sign Out
                                </Button>
                            </div>
                        </>
                    ) : (
                        <>
                            {/* Guest Auth Links */}
                            <div className="space-y-1">
                                <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                    Account
                                </p>
                                {guestAuthLinks.map((link) => (
                                    <Link
                                        key={link.to}
                                        to={link.to}
                                        onClick={onClose}
                                        className="flex items-center rounded-lg px-3 py-3 text-base font-medium text-card-foreground transition-colors hover:bg-muted"
                                    >
                                        {link.label}
                                    </Link>
                                ))}
                            </div>

                            {/* CTA Button */}
                            <div className="mt-6">
                                <Link to="/register" onClick={onClose} className="block">
                                    <Button className="w-full" size="lg">
                                        Get Started
                                    </Button>
                                </Link>
                            </div>
                        </>
                    )}
                </div>
            </nav>
        </>
    )
}

// Footer Component
const Footer: React.FC<{ isAuthenticated: boolean }> = ({ isAuthenticated }) => {
    const currentYear = new Date().getFullYear()

    return (
        <footer className="mt-auto border-t border-border bg-muted">
            <div className="container mx-auto px-4 py-8">
                <div className="flex flex-col items-center gap-6 md:flex-row md:justify-between">
                    {/* Brand */}
                    <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
                            <span className="text-sm font-bold text-primary-foreground">B</span>
                        </div>
                        <span className="font-semibold text-foreground">Brennog</span>
                    </div>

                    {/* Footer Nav */}
                    <nav className="flex flex-wrap items-center justify-center gap-4 text-sm md:gap-6">
                        {isAuthenticated ? (
                            authenticatedNavLinks.map((link) => (
                                <Link
                                    key={link.to}
                                    to={link.to}
                                    className="text-muted-foreground transition-colors hover:text-foreground"
                                >
                                    {link.label}
                                </Link>
                            ))
                        ) : (
                            guestAuthLinks.map((link) => (
                                <Link
                                    key={link.to}
                                    to={link.to}
                                    className="text-muted-foreground transition-colors hover:text-foreground"
                                >
                                    {link.label}
                                </Link>
                            ))
                        )}
                    </nav>

                    {/* Copyright */}
                    <p className="text-sm text-muted-foreground">
                        &copy; {currentYear} Brennog. All rights reserved.
                    </p>
                </div>
            </div>
        </footer>
    )
}

// Main Layout Component
export const Layout: React.FC<PropsWithChildren> = ({ children }) => {
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
    const { data: session, isPending: isLoading } = useSession()

    const isAuthenticated = !!session

    const toggleMobileMenu = () => setIsMobileMenuOpen((prev) => !prev)
    const closeMobileMenu = () => setIsMobileMenuOpen(false)

    const handleSignOut = async () => {
        await signOut()
        window.location.href = "/login"
    }

    return (
        <div className="flex min-h-screen flex-col bg-background font-mono text-foreground">
            <Header
                onMenuToggle={toggleMobileMenu}
                isMenuOpen={isMobileMenuOpen}
                isAuthenticated={isAuthenticated}
                isLoading={isLoading}
                onSignOut={handleSignOut}
            />
            <MobileNav
                isOpen={isMobileMenuOpen}
                onClose={closeMobileMenu}
                isAuthenticated={isAuthenticated}
                isLoading={isLoading}
                onSignOut={handleSignOut}
            />

            <main className="flex-1">
                <div className="container mx-auto px-4 py-8 md:px-6 lg:px-8">
                    <div className="mx-auto max-w-5xl">
                        <div className="rounded-xl border border-border bg-card p-6 shadow-sm md:p-8">
                            {children}
                        </div>
                    </div>
                </div>
            </main>

            <Footer isAuthenticated={isAuthenticated} />
        </div>
    )
}
