export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-md bg-white rounded-xl shadow-sm border border-gray-200 p-8">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold text-gray-900">Contractly</h1>
          <p className="text-sm text-gray-500 mt-1">Contract lifecycle management</p>
        </div>
        {children}
      </div>
    </div>
  )
}
