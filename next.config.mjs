/** @type {import('next').NextConfig} */
const nextConfig = {
    experimental: {
        serverComponentsExternalPackages: ["@prisma/client", "pdf-parse", "mammoth"],
    },
    images: {
        remotePatterns: [
            { protocol: "https", hostname: "**.vercel-storage.com" },
        ],
    },
};

export default nextConfig;
