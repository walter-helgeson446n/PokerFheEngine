pragma solidity ^0.8.24;

import { FHE, euint32, externalEuint32 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract PokerFheEngine is ZamaEthereumConfig {
    
    // Define the structure for encrypted poker data
    struct PokerData {
        euint32 encryptedCard1;   // Encrypted first card
        euint32 encryptedCard2;   // Encrypted second card
        uint256 publicBetAmount;  // Public bet amount
        address playerAddress;    // Player's address
        bool isRevealed;          // Flag to indicate if cards are revealed
        uint32 decryptedCard1;    // Decrypted first card
        uint32 decryptedCard2;    // Decrypted second card
    }
    
    // Mapping to store poker data by player address
    mapping(address => PokerData) public pokerData;
    
    // Array to store all player addresses
    address[] public playerAddresses;
    
    // Events for key actions
    event PlayerJoined(address indexed player);
    event CardsRevealed(address indexed player, uint32 card1, uint32 card2);
    
    constructor() ZamaEthereumConfig() {
    }
    
    // Function for a player to join the game with encrypted cards
    function joinGame(
        externalEuint32 encryptedCard1,
        bytes calldata inputProof1,
        externalEuint32 encryptedCard2,
        bytes calldata inputProof2,
        uint256 betAmount
    ) external {
        // Ensure player hasn't already joined
        require(pokerData[msg.sender].playerAddress == address(0), "Player already joined");
        
        // Validate encrypted inputs
        require(FHE.isInitialized(FHE.fromExternal(encryptedCard1, inputProof1)), "Invalid encrypted card 1");
        require(FHE.isInitialized(FHE.fromExternal(encryptedCard2, inputProof2)), "Invalid encrypted card 2");
        
        // Store player's poker data
        pokerData[msg.sender] = PokerData({
            encryptedCard1: FHE.fromExternal(encryptedCard1, inputProof1),
            encryptedCard2: FHE.fromExternal(encryptedCard2, inputProof2),
            publicBetAmount: betAmount,
            playerAddress: msg.sender,
            isRevealed: false,
            decryptedCard1: 0,
            decryptedCard2: 0
        });
        
        // Allow this contract to use the encrypted values
        FHE.allowThis(pokerData[msg.sender].encryptedCard1);
        FHE.allowThis(pokerData[msg.sender].encryptedCard2);
        
        // Make encrypted values publicly decryptable
        FHE.makePubliclyDecryptable(pokerData[msg.sender].encryptedCard1);
        FHE.makePubliclyDecryptable(pokerData[msg.sender].encryptedCard2);
        
        // Add player to the list
        playerAddresses.push(msg.sender);
        
        // Emit event
        emit PlayerJoined(msg.sender);
    }
    
    // Function to reveal a player's cards
    function revealCards(
        bytes memory abiEncodedClearCard1,
        bytes memory decryptionProof1,
        bytes memory abiEncodedClearCard2,
        bytes memory decryptionProof2
    ) external {
        // Ensure player exists and cards aren't already revealed
        require(pokerData[msg.sender].playerAddress != address(0), "Player not found");
        require(!pokerData[msg.sender].isRevealed, "Cards already revealed");
        
        // Prepare ciphertexts for verification
        bytes32[] memory cts1 = new bytes32[](1);
        cts1[0] = FHE.toBytes32(pokerData[msg.sender].encryptedCard1);
        
        bytes32[] memory cts2 = new bytes32[](1);
        cts2[0] = FHE.toBytes32(pokerData[msg.sender].encryptedCard2);
        
        // Verify decryption proofs
        FHE.checkSignatures(cts1, abiEncodedClearCard1, decryptionProof1);
        FHE.checkSignatures(cts2, abiEncodedClearCard2, decryptionProof2);
        
        // Decode revealed card values
        uint32 decodedCard1 = abi.decode(abiEncodedClearCard1, (uint32));
        uint32 decodedCard2 = abi.decode(abiEncodedClearCard2, (uint32));
        
        // Update player's data with revealed cards
        pokerData[msg.sender].decryptedCard1 = decodedCard1;
        pokerData[msg.sender].decryptedCard2 = decodedCard2;
        pokerData[msg.sender].isRevealed = true;
        
        // Emit event
        emit CardsRevealed(msg.sender, decodedCard1, decodedCard2);
    }
    
    // Function to get a player's encrypted cards
    function getEncryptedCards(address playerAddress) external view returns (euint32, euint32) {
        // Ensure player exists
        require(pokerData[playerAddress].playerAddress != address(0), "Player not found");
        
        // Return encrypted cards
        return (pokerData[playerAddress].encryptedCard1, pokerData[playerAddress].encryptedCard2);
    }
    
    // Function to get a player's poker data
    function getPlayerData(address playerAddress) external view returns (
        uint256 betAmount,
        bool isRevealed,
        uint32 card1,
        uint32 card2
    ) {
        // Ensure player exists
        require(pokerData[playerAddress].playerAddress != address(0), "Player not found");
        
        // Return player's data
        return (
            pokerData[playerAddress].publicBetAmount,
            pokerData[playerAddress].isRevealed,
            pokerData[playerAddress].decryptedCard1,
            pokerData[playerAddress].decryptedCard2
        );
    }
    
    // Function to get all player addresses
    function getAllPlayers() external view returns (address[] memory) {
        return playerAddresses;
    }
    
    // Function to check if the contract is available
    function isAvailable() public pure returns (bool) {
        return true;
    }
}