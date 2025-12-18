# Private On-chain Poker Engine 🎲

The **Private On-chain Poker Engine** revolutionizes the way poker games are played on the blockchain by securely encrypting all gameplay using **Zama's Fully Homomorphic Encryption technology**. This innovative platform addresses the critical challenges of on-chain poker, ensuring a fair and private gaming experience without revealing players' hands until the very end.

## The Challenge: Transparency vs. Privacy 🔍

In traditional on-chain poker systems, the visibility of player hands can lead to significant unfair advantages and trust issues among players. The transparency of blockchain is a double-edged sword: while it allows for verifiable gameplay, it simultaneously exposes sensitive information, such as card distributions, which could be exploited by malicious participants. The primary issue revolves around the “open-hand” challenge — how can players trust that the game is fair while maintaining their privacy?

## How FHE Transforms Poker 🌟

**Zama's Fully Homomorphic Encryption (FHE)** provides a groundbreaking solution to the transparency vs. privacy conflict in on-chain poker. Using Zama's open-source libraries, the **PokerFheEngine** ensures that hands are processed in a fully encrypted state. This means that even while calculations are being made, no player can view other players' cards, thus preserving the integrity of the game. With components from Zama’s advanced libraries like **Concrete** and **TFHE-rs**, the engine creates an environment where:

- The shuffling of the deck is encrypted.
- Hand comparisons occur without revealing the actual cards.
- Betting pools remain confidential while ensuring fairness in gameplay.

This allows players to engage in premium poker experiences without sacrificing their privacy or the integrity of the game.

## Core Functionalities 🛠️

### Key Features:
1. **Encrypted Shuffling Protocol**: Ensures that deck shuffling is performed in an encrypted manner, preventing card predictability.
2. **FHE Hand Comparison Logic**: Compares players' hands using encrypted data, maintaining privacy throughout the game.
3. **Confidential Betting Pools**: Allows for private stakes and betting strategies without exposing personal data.
4. **Fairness Verification**: Provides mechanisms to verify that the game was played fairly, even though player hands remain hidden until the showdown.

## Technology Stack ⚙️

- **Zama SDK** (Concrete, TFHE-rs)
- Node.js
- Hardhat or Foundry
- Solidity

## Project Structure 📁

Here is the primary directory structure for the **PokerFheEngine** project:
PokerFheEngine/
├── contracts/
│   └── PokerFheEngine.sol
├── scripts/
│   └── deploy.js
├── test/
│   └── PokerFheEngine.test.js
├── package.json
└── README.md

## Getting Started 🚀

To set up the **Private On-chain Poker Engine** on your local machine, follow these instructions:

### Prerequisites:
- Node.js (version 14.x or higher)
- Hardhat or Foundry

### Installation Steps:
1. **Download the project files** to your local machine (please do not use `git clone`).
2. Navigate to the project folder via the command line.
3. Run the following command to install the necessary dependencies, including Zama FHE libraries:bash
   npm install

This will fetch all required libraries, setting up your environment for development and testing.

## Building and Running the Engine 🔄

Once the installation is complete, you can compile the smart contracts and run tests using the following commands:

- To compile the smart contracts:bash
  npx hardhat compile

- To run tests to ensure everything works as expected:bash
  npx hardhat test

- To deploy the contracts to a blockchain (make sure to configure the network in your Hardhat settings):bash
  npx hardhat run scripts/deploy.js --network <your-network>

## Example: Using the PokerFheEngine 🃏

Here is an example of how to initiate a game with the **PokerFheEngine** library:javascript
const PokerFheEngine = artifacts.require("PokerFheEngine");

async function startGame() {
    const pokerEngineInstance = await PokerFheEngine.deployed();
    
    // Start a new game with encrypted shuffling
    await pokerEngineInstance.startNewGame({ from: player1 });

    // Player raises their bet in a confidential manner
    await pokerEngineInstance.placeBet(encryptedBetAmount, { from: player1 });

    // The game continues with all actions in encrypted state
}

This snippet outlines the initiation of a new poker game and demonstrates the secure betting functionality inherent in the PokerFheEngine.

## Acknowledgements 🙏

This project is **Powered by Zama**. We extend our heartfelt thanks to the Zama team for their pioneering innovations in Fully Homomorphic Encryption. Their open-source tools have made it possible to build confidential and reliable blockchain applications, allowing projects like the Private On-chain Poker Engine to flourish.