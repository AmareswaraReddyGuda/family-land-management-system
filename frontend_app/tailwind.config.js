/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                primary: '#0f172a',
                secondary: '#334155',
                accent: '#3b82f6',
                success: '#10b981',
                danger: '#ef4444'
            },
            animation: {
                blob: "blob 10s infinite",
                shimmer: "shimmer 3s infinite",
            },
            keyframes: {
                blob: {
                    "0%": { transform: "translate(0px, 0px) scale(1)" },
                    "33%": { transform: "translate(30px, -50px) scale(1.1)" },
                    "66%": { transform: "translate(-20px, 20px) scale(0.9)" },
                    "100%": { transform: "translate(0px, 0px) scale(1)" },
                },
                shimmer: {
                    "100%": { transform: "translateX(100%)" }
                }
            }
        },
    },
    plugins: [],
}
