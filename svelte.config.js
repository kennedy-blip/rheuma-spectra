import adapterStatic from '@sveltejs/adapter-static';
import adapterVercel from '@sveltejs/adapter-vercel';

const isCapacitorBuild = process.env.CAPACITOR_BUILD === '1';

/** @type {import('@sveltejs/kit').Config} */
const config = {
  kit: {
    adapter: isCapacitorBuild
      ? adapterStatic({
          pages: 'build',
          assets: 'build',
          fallback: 'index.html',
          precompress: false,
          strict: false
        })
      : adapterVercel({
          runtime: 'nodejs22.x'
        })
  }
};

export default config;
