import path from 'node:path';
import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  // Allow access to remote image placeholder.
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        port: '',
        pathname: '/**', // This allows any path under the hostname
      },
    ],
  },
  output: 'standalone',
  transpilePackages: ['motion'],
  webpack: (config, {dev, isServer}) => {
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    // Do not modify—file watching is disabled to prevent flickering during agent edits.
    if (dev && process.env.DISABLE_HMR === 'true') {
      config.watchOptions = {
        ignored: /.*/,
      };
    }

    // Cloudflare Workers forbid `new Function()` / `eval()`.
    // On the server bundle, `@firebase/firestore`'s Node entry pulls in
    // `@grpc/proto-loader` -> `protobufjs`, which throws EvalError at SSR time
    // and turns every page into HTTP 500. Browser bundles keep the real SDK.
    if (isServer) {
      const firestoreStub = path.resolve(process.cwd(), 'lib/firebase-firestore-ssr-stub.ts');
      config.resolve = config.resolve || {};
      config.resolve.alias = {
        ...(config.resolve.alias || {}),
        'firebase/firestore': firestoreStub,
        '@firebase/firestore': firestoreStub,
        '@grpc/grpc-js': false,
        '@grpc/proto-loader': false,
        protobufjs: false,
      };
    }

    return config;
  },
};

export default nextConfig;
