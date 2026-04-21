// frontend/src/context/Web3Context.jsx
import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { ethers } from "ethers";
import CaseRegistryABI   from "../abi/CaseRegistry.json";
import HearingHistoryABI from "../abi/HearingHistory.json";
import JudicialDAOABI    from "../abi/JudicialDAO.json";

const Web3Context = createContext(null);

export function Web3Provider({ children }) {
  const [provider,      setProvider]      = useState(null);
  const [signer,        setSigner]        = useState(null);
  const [account,       setAccount]       = useState(null);
  const [chainId,       setChainId]       = useState(null);
  const [isConnecting,  setIsConnecting]  = useState(false);
  const [contracts,     setContracts]     = useState({});

  // ── Init contracts ──────────────────────────────────────────────────────────
  const initContracts = useCallback((signerOrProvider) => {
    setContracts({
      caseRegistry:   new ethers.Contract(
        CaseRegistryABI.address,   CaseRegistryABI.abi,   signerOrProvider
      ),
      hearingHistory: new ethers.Contract(
        HearingHistoryABI.address, HearingHistoryABI.abi, signerOrProvider
      ),
      judicialDAO:    new ethers.Contract(
        JudicialDAOABI.address,    JudicialDAOABI.abi,    signerOrProvider
      ),
    });
  }, []);

  // ── Connect MetaMask ────────────────────────────────────────────────────────
  const connect = useCallback(async () => {
    if (!window.ethereum) {
      throw new Error("MetaMask not installed. Please install the MetaMask extension.");
    }

    setIsConnecting(true);
    try {
      const web3Provider = new ethers.providers.Web3Provider(window.ethereum);
      await web3Provider.send("eth_requestAccounts", []);

      const web3Signer = web3Provider.getSigner();
      const address    = await web3Signer.getAddress();
      const network    = await web3Provider.getNetwork();

      // Verify correct network
      const expectedChainId = parseInt(process.env.REACT_APP_CHAIN_ID || "1337");
      if (network.chainId !== expectedChainId) {
        await switchNetwork(expectedChainId);
      }

      setProvider(web3Provider);
      setSigner(web3Signer);
      setAccount(address);
      setChainId(network.chainId);
      initContracts(web3Signer);

      localStorage.setItem("walletConnected", "true");
      return address;
    } finally {
      setIsConnecting(false);
    }
  }, [initContracts]);

  // ── Switch network ──────────────────────────────────────────────────────────
  const switchNetwork = async (chainId) => {
    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: `0x${chainId.toString(16)}` }],
      });
    } catch (err) {
      if (err.code === 4902) {
        // Network not added — add it
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [{
            chainId:         `0x${chainId.toString(16)}`,
            chainName:       process.env.REACT_APP_NETWORK_NAME || "Judicial Network",
            rpcUrls:         [process.env.REACT_APP_RPC_URL || "http://localhost:8545"],
            nativeCurrency:  { name: "ETH", symbol: "ETH", decimals: 18 },
          }],
        });
      } else {
        throw err;
      }
    }
  };

  // ── Disconnect ──────────────────────────────────────────────────────────────
  const disconnect = useCallback(() => {
    setProvider(null);
    setSigner(null);
    setAccount(null);
    setChainId(null);
    setContracts({});
    localStorage.removeItem("walletConnected");
  }, []);

  // ── Sign a message for auth ─────────────────────────────────────────────────
  const signMessage = useCallback(async (message) => {
    if (!signer) throw new Error("Wallet not connected");
    return signer.signMessage(message);
  }, [signer]);

  // ── Sign typed data (EIP-712) ───────────────────────────────────────────────
  const signTypedData = useCallback(async (domain, types, value) => {
    if (!signer) throw new Error("Wallet not connected");
    return signer._signTypedData(domain, types, value);
  }, [signer]);

  // ── Auto-reconnect on page load ─────────────────────────────────────────────
  useEffect(() => {
    const autoConnect = async () => {
      if (localStorage.getItem("walletConnected") && window.ethereum) {
        try { await connect(); } catch { /* ignore */ }
      }
    };
    autoConnect();
  }, [connect]);

  // ── MetaMask event listeners ────────────────────────────────────────────────
  useEffect(() => {
    if (!window.ethereum) return;

    const onAccountsChanged = (accounts) => {
      if (accounts.length === 0) {
        disconnect();
      } else if (accounts[0] !== account) {
        setAccount(accounts[0]);
      }
    };

    const onChainChanged = () => window.location.reload();

    window.ethereum.on("accountsChanged", onAccountsChanged);
    window.ethereum.on("chainChanged",    onChainChanged);

    return () => {
      window.ethereum.removeListener("accountsChanged", onAccountsChanged);
      window.ethereum.removeListener("chainChanged",    onChainChanged);
    };
  }, [account, disconnect]);

  const value = {
    provider,
    signer,
    account,
    chainId,
    contracts,
    isConnected:  !!account,
    isConnecting,
    connect,
    disconnect,
    signMessage,
    signTypedData,
  };

  return (
    <Web3Context.Provider value={value}>
      {children}
    </Web3Context.Provider>
  );
}

export const useWeb3 = () => {
  const ctx = useContext(Web3Context);
  if (!ctx) throw new Error("useWeb3 must be used inside <Web3Provider>");
  return ctx;
};
