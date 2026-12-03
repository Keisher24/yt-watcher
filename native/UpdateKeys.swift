// Owner-only tooling. Never prints private key material.
import Foundation
import CryptoKit
import Darwin

func fail(_ text: String) -> Never {
    FileHandle.standardError.write(Data((text + "\n").utf8))
    exit(1)
}
guard CommandLine.arguments.count == 3 else { fail("Usage: update-keys generate|public PRIVATE_KEY_FILE") }
let command = CommandLine.arguments[1]
let file = CommandLine.arguments[2]
do {
    let key: Curve25519.Signing.PrivateKey
    if command == "generate" {
        key = Curve25519.Signing.PrivateKey()
        let descriptor = open(file, O_WRONLY | O_CREAT | O_EXCL, 0o600)
        guard descriptor >= 0 else { fail("Key file already exists or cannot be created. Refusing to overwrite it.") }
        let data = Data((key.rawRepresentation.base64EncodedString() + "\n").utf8)
        let handle = FileHandle(fileDescriptor: descriptor, closeOnDealloc: true)
        try handle.write(contentsOf: data)
        try handle.close()
    } else if command == "public" {
        let text = try String(contentsOfFile: file, encoding: .utf8).trimmingCharacters(in: .whitespacesAndNewlines)
        guard let data = Data(base64Encoded: text), data.count == 32 else { fail("Expected a base64 Ed25519 seed. Key contents will not be displayed.") }
        key = try Curve25519.Signing.PrivateKey(rawRepresentation: data)
    } else { fail("Unknown command.") }
    print(key.publicKey.rawRepresentation.base64EncodedString())
} catch { fail("Signing key operation failed. Check the file and its permissions.") }
