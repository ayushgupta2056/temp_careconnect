module.exports = [
"[externals]/prettier/plugins/html [external] (prettier/plugins/html, esm_import, [project]/node_modules/prettier, async loader)", ((__turbopack_context__) => {

__turbopack_context__.v((parentImport) => {
    return Promise.all([
  "server/chunks/[externals]_prettier_plugins_html_19qkpujf42jz6._.js"
].map((chunk) => __turbopack_context__.l(chunk))).then(() => {
        return parentImport("[externals]/prettier/plugins/html [external] (prettier/plugins/html, esm_import, [project]/node_modules/prettier)");
    });
});
}),
"[externals]/prettier/standalone [external] (prettier/standalone, esm_import, [project]/node_modules/prettier, async loader)", ((__turbopack_context__) => {

__turbopack_context__.v((parentImport) => {
    return Promise.all([
  "server/chunks/[externals]_prettier_standalone_0z3gjrip6uwsx._.js"
].map((chunk) => __turbopack_context__.l(chunk))).then(() => {
        return parentImport("[externals]/prettier/standalone [external] (prettier/standalone, esm_import, [project]/node_modules/prettier)");
    });
});
}),
"[project]/node_modules/next/dist/compiled/react-dom/server.node.js [app-route] (ecmascript, async loader)", ((__turbopack_context__) => {

__turbopack_context__.v((parentImport) => {
    return Promise.all([
  "server/chunks/node_modules_next_dist_compiled_1-xh5k4bb8fgr._.js",
  "server/chunks/[externals]_async_hooks_17_cyb_v-kf5i._.js"
].map((chunk) => __turbopack_context__.l(chunk))).then(() => {
        return parentImport("[project]/node_modules/next/dist/compiled/react-dom/server.node.js [app-route] (ecmascript)");
    });
});
}),
];