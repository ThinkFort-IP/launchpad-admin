"use client";

import { auth, provider } from "@/lib/firebase";
import { signInWithPopup } from "firebase/auth";
import { useRouter } from "next/navigation";

export default function Login() {
  const router = useRouter();

  const handleLogin = async () => {
    try {
      const result = await signInWithPopup(auth, provider);

      // Get token
      const token = await result.user.getIdToken();

      // Save token
      localStorage.setItem("token", token);

      router.push("/");
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div className="flex items-center justify-center h-screen bg-gradient-to-b from-white via-sky-50/60 to-white">
      <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white/95 p-8 shadow-[0_20px_60px_rgba(15,23,42,0.12)]">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-400">
          Launchpad Admin
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-slate-900">
          Sign in to manage access
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Only admins can update user roles and tool permissions.
        </p>
        <button
          onClick={handleLogin}
          className="mt-6 w-full rounded-full bg-slate-900 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-white"
        >
          Sign in with Google
        </button>
      </div>
    </div>
  );
}
