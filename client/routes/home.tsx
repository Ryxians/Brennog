import { createRoute } from "@tanstack/react-router"
import { rootRoute } from "@/components/layout.tsx"
import { useSession } from "@/lib/auth"
import { useEffect } from "react"

export const homeRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: HomePage,
})

function HomePage() {
    const { data: session, isPending } = useSession()

    useEffect(() => {
        if (!isPending) {
            if (session) {
                window.location.href = "/pantry"
            } else {
                window.location.href = "/login"
            }
        }
    }, [session, isPending])

    return (
        <div className="text-center py-12">
            <p className="text-muted-foreground">Redirecting...</p>
        </div>
    )
}
