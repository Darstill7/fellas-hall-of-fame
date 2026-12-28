import {canonicalAliasURL} from './fellas-design-v31.mjs';
if(typeof location!=='undefined'){const target=canonicalAliasURL(location.href);if(target)location.replace(target.href)}
