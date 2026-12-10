import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { token, user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [latestTokenStatus, setLatestTokenStatus] = useState(null);
  const [turnApproachingAlert, setTurnApproachingAlert] = useState(null);
  const [liveQueueData, setLiveQueueData] = useState(null);
  const [counterUpdate, setCounterUpdate] = useState(null);

  useEffect(() => {
    // Connect to Socket.IO server passing JWT token in auth handshake
    const socketUrl = window.location.origin;
    const socketInstance = io(socketUrl, {
      auth: {
        token: token || localStorage.getItem('queueless_token') || '',
      },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });

    socketInstance.on('connect', () => {
      console.log('📡 Socket.IO connected:', socketInstance.id);
      setIsConnected(true);

      // If user is authenticated, join their protected user room
      if (user?.id || user?._id) {
        const userId = user.id || user._id;
        socketInstance.emit('join_user', userId);
      }
    });

    socketInstance.on('disconnect', () => {
      console.log('📡 Socket.IO disconnected');
      setIsConnected(false);
    });

    // Listen for live token status changes
    socketInstance.on('token_status_changed', (data) => {
      console.log('⚡ Socket event: token_status_changed', data);
      setLatestTokenStatus(data);
    });

    // Listen for turn approaching alert
    socketInstance.on('turn_approaching', (alertData) => {
      console.log('🔔 Socket event: turn_approaching', alertData);
      setTurnApproachingAlert(alertData);
    });

    // Listen for queue updates in subscribed facility
    socketInstance.on('queue_updated', (queueData) => {
      console.log('🔄 Socket event: queue_updated', queueData);
      setLiveQueueData(queueData);
    });

    // Listen for counter status updates
    socketInstance.on('counter_updated', (counterData) => {
      console.log('🏢 Socket event: counter_updated', counterData);
      setCounterUpdate(counterData);
    });

    setSocket(socketInstance);

    return () => {
      socketInstance.disconnect();
    };
  }, [token, user]);

  // Helper to join a service centre facility room
  const joinCentre = useCallback(
    (centreId) => {
      if (socket && centreId) {
        socket.emit('join_service_centre', centreId);
      }
    },
    [socket]
  );

  const leaveCentre = useCallback(
    (centreId) => {
      if (socket && centreId) {
        socket.emit('leave_service_centre', centreId);
      }
    },
    [socket]
  );

  const joinQueue = useCallback(
    (centreId, serviceId) => {
      if (socket && centreId && serviceId) {
        socket.emit('join_queue', { centreId, serviceId });
      }
    },
    [socket]
  );

  return (
    <SocketContext.Provider
      value={{
        socket,
        isConnected,
        latestTokenStatus,
        turnApproachingAlert,
        liveQueueData,
        counterUpdate,
        joinCentre,
        leaveCentre,
        joinQueue,
        clearTurnAlert: () => setTurnApproachingAlert(null),
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};
