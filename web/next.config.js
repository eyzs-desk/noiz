/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@noiz/shared'],
  images: {
    unoptimized: true,
  },
};

module.exports = nextConfig;
