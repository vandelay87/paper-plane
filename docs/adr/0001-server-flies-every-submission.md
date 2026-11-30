# The server flies every submission itself

A submission carries the design and throw, never a distance. The leaderboard runs the same simulation from core on them and stores the distance it gets, so a score cannot be faked by editing the browser's code or requests. Because integrity comes from re-flying, not from secrecy, core is published openly on npm and ships in the browser bundle.

## Considered Options

- **Trust the client's distance, with obfuscation or signing.** Rejected: anything the browser can sign, a player can sign too.
- **Run the whole game on the server.** Rejected: throws would wait on the network, and a flight costs about 0.1 ms to simulate, so re-flying is nearly free.
