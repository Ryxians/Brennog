import { useState } from "react"
import { createRoute } from "@tanstack/react-router"
import { rootRoute } from "@/components/layout.tsx"
import { Button } from "@/components/ui/button"
import { TextField, Input } from "@/components/ui/textfield"
import { Label } from "@/components/ui/field"
import { signIn } from "@/lib/auth"

export const loginRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/login",
    component: LoginPage,
})

function LoginPage() {
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError(null)
        setLoading(true)

        try {
            const result = await signIn.email({
                email,
                password,
            })
            if (result.error) {
                setError(result.error.message ?? "Login failed")
            } else {
                window.location.href = "/pantry"
            }
        } catch {
            setError("An unexpected error occurred")
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="max-w-md mx-auto">
            <h1 className="text-2xl font-bold mb-6">Login</h1>

            <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                    <div className="p-3 bg-destructive/10 border border-destructive text-destructive rounded-md text-sm">
                        {error}
                    </div>
                )}

                <TextField value={email} onChange={setEmail}>
                    <Label>Email</Label>
                    <Input type="email" placeholder="you@example.com" required />
                </TextField>

                <TextField value={password} onChange={setPassword}>
                    <Label>Password</Label>
                    <Input type="password" placeholder="••••••••" required />
                </TextField>

                <Button type="submit" className="w-full" isDisabled={loading}>
                    {loading ? "Signing in..." : "Sign In"}
                </Button>
            </form>

            <p className="mt-4 text-center text-sm text-muted-foreground">
                Don't have an account?{" "}
                <a href="/register" className="text-primary underline">
                    Register
                </a>
            </p>
        </div>
    )
}
