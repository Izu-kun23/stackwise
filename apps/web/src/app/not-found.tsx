import Link from "next/link";
export default function NotFound() { return <div className="mx-auto w-full max-w-2xl px-4 pt-20"><h1 className="text-4xl">There is no page here</h1><p className="mt-4 mb-6">The address may be mistyped, or the page may have been removed.</p><Link href="/" className="btn btn-main">Go to the start</Link></div>; }
