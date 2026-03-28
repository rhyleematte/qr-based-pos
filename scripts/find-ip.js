const os = require('os');
const interfaces = os.networkInterfaces();

console.log('--- WiFi / Local Network IP Discovery ---');
console.log('To allow other devices on your WiFi to see the menu, use one of these addresses:');

for (const devName in interfaces) {
    const iface = interfaces[devName];

    for (let i = 0; i < iface.length; i++) {
        const alias = iface[i];
        if (alias.family === 'IPv4' && alias.address !== '127.0.0.1' && !alias.internal) {
            console.log(`- ${devName}: http://${alias.address}:3000`);
        }
    }
}

console.log('\nCopy the IP address (e.g. 192.168.1.5) and paste it into the "Server WiFi IP" field in your Seller Portal.');
