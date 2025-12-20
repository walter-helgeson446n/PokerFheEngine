import { ConnectButton } from '@rainbow-me/rainbowkit';
import '@rainbow-me/rainbowkit/styles.css';
import React, { useEffect, useState } from "react";
import { getContractReadOnly, getContractWithSigner } from "./components/useContract";
import "./App.css";
import { useAccount } from 'wagmi';
import { useFhevm, useEncrypt, useDecrypt } from '../fhevm-src';

interface PokerGameData {
  id: string;
  name: string;
  publicValue1: number;
  publicValue2: number;
  description: string;
  creator: string;
  timestamp: number;
  isVerified: boolean;
  decryptedValue: number;
  encryptedValueHandle?: string;
}

const App: React.FC = () => {
  const { address, isConnected } = useAccount();
  const [loading, setLoading] = useState(true);
  const [games, setGames] = useState<PokerGameData[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creatingGame, setCreatingGame] = useState(false);
  const [transactionStatus, setTransactionStatus] = useState<{ visible: boolean; status: "pending" | "success" | "error"; message: string; }>({ 
    visible: false, 
    status: "pending" as const, 
    message: "" 
  });
  const [newGameData, setNewGameData] = useState({ name: "", handValue: "", betAmount: "" });
  const [selectedGame, setSelectedGame] = useState<PokerGameData | null>(null);
  const [decryptedValue, setDecryptedValue] = useState<number | null>(null);
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [contractAddress, setContractAddress] = useState("");
  const [fhevmInitializing, setFhevmInitializing] = useState(false);
  const [showConnectPrompt, setShowConnectPrompt] = useState(false);
  const [userHistory, setUserHistory] = useState<{action: string, time: number, data?: any}[]>([]);
  const [stats, setStats] = useState({totalGames: 0, verifiedGames: 0, totalBets: 0, activePlayers: 0});
  const [realTimeData, setRealTimeData] = useState({gamesCreatedLastHour: 0, averagePotSize: 0, verificationRate: 0});

  const { status, initialize, isInitialized } = useFhevm();
  const { encrypt, isEncrypting} = useEncrypt();
  const { verifyDecryption, isDecrypting: fheIsDecrypting } = useDecrypt();

  useEffect(() => {
    const initFhevmAfterConnection = async () => {
      if (!isConnected) {
        return;
      }
      
      if (isInitialized) {
        return;
      }
      
      if (fhevmInitializing) {
        return;
      }
      
      try {
        setFhevmInitializing(true);
        await initialize();
        addUserHistory("FHEVM Initialized", Date.now());
      } catch (error) {
        console.error('Failed to initialize FHEVM:', error);
        setTransactionStatus({ 
          visible: true, 
          status: "error", 
          message: "FHEVM initialization failed" 
        });
        setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      } finally {
        setFhevmInitializing(false);
      }
    };

    initFhevmAfterConnection();
  }, [isConnected, isInitialized, initialize, fhevmInitializing]);

  useEffect(() => {
    const loadDataAndContract = async () => {
      try {
        await loadData();
        if (isConnected) {
          const contract = await getContractReadOnly();
          if (contract) setContractAddress(await contract.getAddress());
        }
      } catch (error) {
        console.error('Failed to load data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadDataAndContract();
  }, [isConnected]);

  useEffect(() => {
    const interval = setInterval(() => {
      updateRealTimeData();
    }, 10000);
    return () => clearInterval(interval);
  }, [games]);

  const updateRealTimeData = () => {
    const now = Date.now();
    const oneHourAgo = now - 3600000;
    const recentGames = games.filter(game => game.timestamp * 1000 > oneHourAgo);
    const verifiedGames = games.filter(game => game.isVerified);
    const totalBets = games.reduce((sum, game) => sum + game.publicValue2, 0);
    const uniquePlayers = [...new Set(games.map(game => game.creator))];
    
    setRealTimeData({
      gamesCreatedLastHour: recentGames.length,
      averagePotSize: games.length > 0 ? Math.floor(totalBets / games.length) : 0,
      verificationRate: games.length > 0 ? (verifiedGames.length / games.length) * 100 : 0
    });
    
    setStats({
      totalGames: games.length,
      verifiedGames: verifiedGames.length,
      totalBets: totalBets,
      activePlayers: uniquePlayers.length
    });
  };

  const addUserHistory = (action: string, time: number, data?: any) => {
    setUserHistory(prev => [{action, time, data}, ...prev.slice(0, 9)]);
  };

  const loadData = async () => {
    setIsRefreshing(true);
    try {
      const contract = await getContractReadOnly();
      if (!contract) {
        console.warn('No contract available');
        setGames([]);
        return;
      }
      
      const businessIds = await contract.getAllBusinessIds();
      const gamesList: PokerGameData[] = [];
      
      for (const businessId of businessIds) {
        try {
          const businessData = await contract.getBusinessData(businessId);
          gamesList.push({
            id: businessId,
            name: businessData.name,
            publicValue1: Number(businessData.publicValue1) || 0,
            publicValue2: Number(businessData.publicValue2) || 0,
            description: businessData.description,
            creator: businessData.creator,
            timestamp: Number(businessData.timestamp),
            isVerified: businessData.isVerified,
            decryptedValue: Number(businessData.decryptedValue) || 0
          });
        } catch (e) {
          console.error('Error loading business data:', e);
        }
      }
      
      setGames(gamesList);
      addUserHistory("Data Refreshed", Date.now(), {count: gamesList.length});
    } catch (e) {
      console.error('Failed to load data from blockchain:', e);
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Failed to load data" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      setGames([]);
    } finally { 
      setIsRefreshing(false); 
    }
  };

  const handleCreateClick = () => {
    if (!isConnected) {
      setShowConnectPrompt(true);
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to create" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    if (!isInitialized || fhevmInitializing) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM initializing" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setShowCreateModal(true);
  };

  const createGame = async () => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return; 
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setCreatingGame(true);
    setTransactionStatus({ visible: true, status: "pending", message: "Creating with FHE..." });
    
    try {
      const contract = await getContractWithSigner();
      if (!contract) throw new Error("Failed to get contract");
      
      const handValue = parseInt(newGameData.handValue) || 0;
      const businessId = `poker-${Date.now()}`;
      
      const encryptedResult = await encrypt(contractAddress, address, handValue);
      
      const tx = await contract.createBusinessData(
        businessId,
        newGameData.name,
        encryptedResult.encryptedData,
        encryptedResult.proof,
        0,
        parseInt(newGameData.betAmount) || 0,
        "Poker Game Hand"
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Waiting for confirmation..." });
      await tx.wait();
      
      setTransactionStatus({ visible: true, status: "success", message: "Game created!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      await loadData();
      setShowCreateModal(false);
      setNewGameData({ name: "", handValue: "", betAmount: "" });
      addUserHistory("Game Created", Date.now(), {id: businessId, name: newGameData.name});
    } catch (e: any) {
      const errorMessage = e.message?.includes("user rejected transaction") 
        ? "Transaction rejected" 
        : "Submission failed: " + (e.message || "Unknown error");
      setTransactionStatus({ visible: true, status: "error", message: errorMessage });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setCreatingGame(false); 
    }
  };

  const handleDecryptClick = async (businessId: string) => {
    if (!isConnected) {
      setShowConnectPrompt(true);
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to decrypt" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null;
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null;
    }
    
    return await decryptData(businessId);
  };

  const decryptData = async (businessId: string): Promise<number | null> => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    }
    
    setIsDecrypting(true);
    try {
      const contractRead = await getContractReadOnly();
      if (!contractRead) return null;
      
      const businessData = await contractRead.getBusinessData(businessId);
      if (businessData.isVerified) {
        const storedValue = Number(businessData.decryptedValue) || 0;
        
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        
        return storedValue;
      }
      
      const contractWrite = await getContractWithSigner();
      if (!contractWrite) return null;
      
      const encryptedValueHandle = await contractRead.getEncryptedValue(businessId);
      
      const result = await verifyDecryption(
        [encryptedValueHandle],
        contractAddress,
        (abiEncodedClearValues: string, decryptionProof: string) => 
          contractWrite.verifyDecryption(businessId, abiEncodedClearValues, decryptionProof)
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Verifying..." });
      
      const clearValue = result.decryptionResult.clearValues[encryptedValueHandle];
      
      await loadData();
      
      setTransactionStatus({ visible: true, status: "success", message: "Decrypted successfully!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      addUserHistory("Hand Decrypted", Date.now(), {id: businessId, value: clearValue});
      return Number(clearValue);
      
    } catch (e: any) { 
      if (e.message?.includes("Data already verified")) {
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        
        await loadData();
        return null;
      }
      
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Decryption failed" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    } finally { 
      setIsDecrypting(false); 
    }
  };

  const handleIsAvailable = async () => {
    try {
      const contract = await getContractReadOnly();
      if (!contract) throw new Error("No contract");
      
      const result = await contract.isAvailable();
      
      setTransactionStatus({ 
        visible: true, 
        status: "success", 
        message: "Contract is available" 
      });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      addUserHistory("Contract Check", Date.now(), {available: result});
    } catch (e) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Contract check failed" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    }
  };

  if (loading) return (
    <div className="loading-screen">
      <div className="fhe-spinner"></div>
      <p>Loading encrypted poker...</p>
    </div>
  );

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo">
          <h1>PokerFheEngine</h1>
          <div className="logo-subtitle">FHE Encrypted Poker</div>
        </div>
        
        <div className="header-actions">
          <button 
            onClick={handleIsAvailable} 
            className="available-btn"
          >
            Check Contract
          </button>
          <button 
            onClick={handleCreateClick} 
            className={`create-btn ${!isConnected || !isInitialized ? 'disabled' : ''}`}
            title={!isConnected ? "Connect wallet" : !isInitialized ? "FHEVM initializing" : ""}
          >
            + New Game
          </button>
          <div className="wallet-connect-wrapper">
            <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
          </div>
        </div>
      </header>
      
      {!isConnected && (
        <div className="connection-banner">
          <div className="banner-content">
            <span className="banner-icon">🔐</span>
            <div className="banner-text">
              <strong>Connect Wallet</strong> to initialize FHE operations
            </div>
            <button 
              className="banner-close" 
              onClick={() => setShowConnectPrompt(false)}
            >
              ×
            </button>
          </div>
        </div>
      )}
      
      {showConnectPrompt && (
        <div className="modal-overlay">
          <div className="connect-prompt-modal">
            <div className="modal-header">
              <h2>Connect Wallet</h2>
              <button onClick={() => setShowConnectPrompt(false)} className="close-modal">&times;</button>
            </div>
            
            <div className="modal-body">
              <div className="connect-icon">🔐</div>
              <h3>Wallet Required</h3>
              <p>Connect wallet to:</p>
              
              <div className="connect-steps">
                <div className="step">
                  <div className="step-number">1</div>
                  <div className="step-content">
                    <h4>Initialize FHE</h4>
                    <p>FHEVM initializes after connection</p>
                  </div>
                </div>
                
                <div className="step">
                  <div className="step-number">2</div>
                  <div className="step-content">
                    <h4>Create Games</h4>
                    <p>Encrypt poker hands with FHE</p>
                  </div>
                </div>
                
                <div className="step">
                  <div className="step-number">3</div>
                  <div className="step-content">
                    <h4>Decrypt Data</h4>
                    <p>Verify encrypted hands</p>
                  </div>
                </div>
              </div>
              
              <div className="wallet-connect-center">
                <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
              </div>
            </div>
            
            <div className="modal-footer">
              <button onClick={() => setShowConnectPrompt(false)} className="cancel-btn">Cancel</button>
            </div>
          </div>
        </div>
      )}
      
      <div className="main-content">
        <div className="stats-panel">
          <div className="stat-item">
            <div className="stat-value">{stats.totalGames}</div>
            <div className="stat-label">Total Games</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">{stats.verifiedGames}</div>
            <div className="stat-label">Verified</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">{stats.totalBets}</div>
            <div className="stat-label">Total Bets</div>
          </div>
          <div className="stat-item">
            <div className="stat-value">{stats.activePlayers}</div>
            <div className="stat-label">Players</div>
          </div>
        </div>
        
        <div className="realtime-panel">
          <h3>Real-time Dashboard</h3>
          <div className="realtime-grid">
            <div className="realtime-item">
              <div className="realtime-value">{realTimeData.gamesCreatedLastHour}</div>
              <div className="realtime-label">Last Hour</div>
            </div>
            <div className="realtime-item">
              <div className="realtime-value">{realTimeData.averagePotSize}</div>
              <div className="realtime-label">Avg Pot</div>
            </div>
            <div className="realtime-item">
              <div className="realtime-value">{realTimeData.verificationRate.toFixed(1)}%</div>
              <div className="realtime-label">Verified</div>
            </div>
          </div>
        </div>
        
        <div className="poker-table">
          <div className="table-center">
            <h2>Encrypted Poker Games</h2>
            <div className="table-controls">
              <button 
                onClick={loadData} 
                className="refresh-btn" 
                disabled={isRefreshing}
              >
                {isRefreshing ? "Refreshing..." : "Refresh"}
              </button>
            </div>
          </div>
          
          <div className="table-ring">
            <div className="games-list">
              {games.length === 0 ? (
                <div className="no-games">
                  <p>No poker games found</p>
                  <button 
                    className={`create-btn ${!isConnected || !isInitialized ? 'disabled' : ''}`}
                    onClick={handleCreateClick}
                    title={!isConnected ? "Connect wallet" : !isInitialized ? "FHEVM initializing" : ""}
                  >
                    {!isConnected ? "Connect to Start" : "Create First Game"}
                  </button>
                </div>
              ) : games.map((game, index) => (
                <div 
                  className={`game-item ${selectedGame?.id === game.id ? "selected" : ""} ${game.isVerified ? "verified" : ""}`} 
                  key={index}
                  onClick={() => setSelectedGame(game)}
                >
                  <div className="game-title">{game.name}</div>
                  <div className="game-meta">
                    <span>Bet: {game.publicValue2}</span>
                    <span>Created: {new Date(game.timestamp * 1000).toLocaleDateString()}</span>
                  </div>
                  <div className="game-status">
                    {game.isVerified ? "✅ Verified" : "🔓 Encrypted"}
                    {game.isVerified && game.decryptedValue && (
                      <span className="verified-value">Hand: {game.decryptedValue}</span>
                    )}
                  </div>
                  <div className="game-creator">Player: {game.creator.substring(0, 6)}...{game.creator.substring(38)}</div>
                </div>
              ))}
            </div>
          </div>
          
          <div className="table-actions">
            <div className="action-btn" onClick={handleIsAvailable}>Check</div>
            <div className="action-btn" onClick={handleCreateClick}>Create</div>
            <div className="action-btn" onClick={() => selectedGame && handleDecryptClick(selectedGame.id)}>Reveal</div>
            <div className="action-btn" onClick={loadData}>Refresh</div>
          </div>
        </div>
        
        <div className="history-panel">
          <h3>User History</h3>
          <div className="history-list">
            {userHistory.length === 0 ? (
              <div className="no-history">No actions yet</div>
            ) : userHistory.map((item, index) => (
              <div className="history-item" key={index}>
                <div className="history-time">{new Date(item.time).toLocaleTimeString()}</div>
                <div className="history-action">{item.action}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
      
      {showCreateModal && (
        <div className="modal-overlay">
          <div className="create-game-modal">
            <div className="modal-header">
              <h2>New Poker Game</h2>
              <button onClick={() => setShowCreateModal(false)} className="close-modal">&times;</button>
            </div>
            
            <div className="modal-body">
              <div className="fhe-notice">
                <strong>FHE 🔐 Encryption</strong>
                <p>Hand value encrypted with FHE (Integer only)</p>
              </div>
              
              <div className="form-group">
                <label>Game Name *</label>
                <input 
                  type="text" 
                  name="name" 
                  value={newGameData.name} 
                  onChange={(e) => setNewGameData({...newGameData, name: e.target.value})} 
                  placeholder="Enter game name..." 
                />
              </div>
              
              <div className="form-group">
                <label>Hand Value (Integer) *</label>
                <input 
                  type="number" 
                  name="handValue" 
                  value={newGameData.handValue} 
                  onChange={(e) => setNewGameData({...newGameData, handValue: e.target.value.replace(/[^\d]/g, '')})} 
                  placeholder="Enter hand value..." 
                  step="1"
                  min="0"
                />
                <div className="data-type-label">FHE Encrypted</div>
              </div>
              
              <div className="form-group">
                <label>Bet Amount *</label>
                <input 
                  type="number" 
                  min="0" 
                  name="betAmount" 
                  value={newGameData.betAmount} 
                  onChange={(e) => setNewGameData({...newGameData, betAmount: e.target.value.replace(/[^\d]/g, '')})} 
                  placeholder="Enter bet amount..." 
                />
                <div className="data-type-label">Public Data</div>
              </div>
            </div>
            
            <div className="modal-footer">
              <button onClick={() => setShowCreateModal(false)} className="cancel-btn">Cancel</button>
              <button 
                onClick={createGame} 
                disabled={creatingGame || isEncrypting || !newGameData.name || !newGameData.handValue || !newGameData.betAmount} 
                className="submit-btn"
              >
                {creatingGame || isEncrypting ? "Encrypting..." : "Create Game"}
              </button>
            </div>
          </div>
        </div>
      )}
      
      {selectedGame && (
        <div className="modal-overlay">
          <div className="game-detail-modal">
            <div className="modal-header">
              <h2>Game Details</h2>
              <button onClick={() => { 
                setSelectedGame(null); 
                setDecryptedValue(null); 
              }} className="close-modal">&times;</button>
            </div>
            
            <div className="modal-body">
              <div className="game-info">
                <div className="info-item">
                  <span>Game:</span>
                  <strong>{selectedGame.name}</strong>
                </div>
                <div className="info-item">
                  <span>Player:</span>
                  <strong>{selectedGame.creator.substring(0, 6)}...{selectedGame.creator.substring(38)}</strong>
                </div>
                <div className="info-item">
                  <span>Created:</span>
                  <strong>{new Date(selectedGame.timestamp * 1000).toLocaleString()}</strong>
                </div>
                <div className="info-item">
                  <span>Bet Amount:</span>
                  <strong>{selectedGame.publicValue2}</strong>
                </div>
              </div>
              
              <div className="data-section">
                <h3>Encrypted Hand Data</h3>
                
                <div className="data-row">
                  <div className="data-label">Hand Value:</div>
                  <div className="data-value">
                    {selectedGame.isVerified && selectedGame.decryptedValue ? 
                      `${selectedGame.decryptedValue} (Verified)` : 
                      decryptedValue !== null ? 
                      `${decryptedValue} (Decrypted)` : 
                      "🔒 FHE Encrypted"
                    }
                  </div>
                  {!isConnected ? (
                    <button 
                      className="decrypt-btn disabled"
                      title="Connect wallet to decrypt"
                    >
                      🔐 Connect
                    </button>
                  ) : !isInitialized ? (
                    <button 
                      className="decrypt-btn disabled"
                      title="FHEVM initializing"
                    >
                      ⏳ Initializing
                    </button>
                  ) : (
                    <button 
                      className={`decrypt-btn ${(selectedGame.isVerified || decryptedValue !== null) ? 'decrypted' : ''}`}
                      onClick={() => handleDecryptClick(selectedGame.id).then(setDecryptedValue)} 
                      disabled={isDecrypting}
                    >
                      {isDecrypting ? (
                        "🔓 Verifying..."
                      ) : selectedGame.isVerified ? (
                        "✅ Verified"
                      ) : decryptedValue !== null ? (
                        "🔄 Re-verify"
                      ) : (
                        "🔓 Reveal Hand"
                      )}
                    </button>
                  )}
                </div>
                
                <div className="fhe-info">
                  <div className="fhe-icon">🔐</div>
                  <div>
                    <strong>FHE 🔐 Encryption</strong>
                    <p>Hand value encrypted on-chain. Click to decrypt and verify.</p>
                    {!isConnected && (
                      <p className="fhe-warning">⚠️ Wallet required</p>
                    )}
                  </div>
                </div>
              </div>
              
              {(selectedGame.isVerified || decryptedValue !== null) && (
                <div className="revealed-section">
                  <h3>Hand Revealed</h3>
                  <div className="hand-display">
                    <div className="hand-value">
                      {selectedGame.isVerified ? 
                        selectedGame.decryptedValue : 
                        decryptedValue
                      }
                    </div>
                  </div>
                </div>
              )}
            </div>
            
            <div className="modal-footer">
              <button onClick={() => { 
                setSelectedGame(null); 
                setDecryptedValue(null); 
              }} className="close-btn">Close</button>
              {!selectedGame.isVerified && isConnected && isInitialized && (
                <button 
                  onClick={() => handleDecryptClick(selectedGame.id).then(setDecryptedValue)} 
                  disabled={isDecrypting}
                  className="verify-btn"
                >
                  {isDecrypting ? "Verifying..." : "Verify"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      
      {transactionStatus.visible && (
        <div className="transaction-modal">
          <div className="transaction-content">
            <div className={`transaction-icon ${transactionStatus.status}`}>
              {transactionStatus.status === "pending" && <div className="fhe-spinner"></div>}
              {transactionStatus.status === "success" && <div className="success-icon">✓</div>}
              {transactionStatus.status === "error" && <div className="error-icon">✗</div>}
            </div>
            <div className="transaction-message">{transactionStatus.message}</div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;