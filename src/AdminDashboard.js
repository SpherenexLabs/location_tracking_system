import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { database } from "./firebase";
import { ref as dbRef, onValue, get, set, push } from "firebase/database";
import "./AdminDashboard.css";

const GOOGLE_MAPS_API_KEY = 'AIzaSyA5ReIwel6soo1uIWWRvAIdIubZQKnbjfc';

function AdminDashboard() {
  const navigate = useNavigate();
  // State for all dashboard data
  const [activeTickets, setActiveTickets] = useState([]);
  const [allTickets, setAllTickets] = useState([]);
  const [safetyPhotos, setSafetyPhotos] = useState([]);
  const [callLogs, setCallLogs] = useState([]);
  const [liveLocations, setLiveLocations] = useState([]);
  const [activeUsers, setActiveUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // UI state
  const [selectedTab, setSelectedTab] = useState('dashboard');
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [mapCenter, setMapCenter] = useState({ lat: 12.9716, lng: 77.5946 }); // Bangalore default
  
  // Emergency Call Interface State
  const [activeCall, setActiveCall] = useState(null);
  const [callStatus, setCallStatus] = useState(null);
  const [showCallInterface, setShowCallInterface] = useState(false);
  const [showVerificationForm, setShowVerificationForm] = useState(false);
  
  // User Verification Workflow State
  const [verificationData, setVerificationData] = useState({
    ticketCode: '',
    issueDetails: '',
    photoInstructed: false,
    callNotes: ''
  });
  
  // Incident Monitoring System State
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [showPhotoPreview, setShowPhotoPreview] = useState(false);
  const [showRouteMap, setShowRouteMap] = useState(false);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [showClosurePanel, setShowClosurePanel] = useState(false);
  const [userRoute, setUserRoute] = useState([]);
  const [caseReport, setCaseReport] = useState(null);
  
  // Real-time Alert System State
  const [newPhotoAlert, setNewPhotoAlert] = useState(null);
  const [newCallAlert, setNewCallAlert] = useState(null);
  const [lastPhotoCount, setLastPhotoCount] = useState({});
  const [lastCallCount, setLastCallCount] = useState({});
  
  // Check admin authentication
  useEffect(() => {
    const adminLoggedIn = localStorage.getItem('adminLoggedIn');
    if (!adminLoggedIn || adminLoggedIn !== 'true') {
      navigate('/admin');
      return;
    }
  }, [navigate]);

  // Admin logout function
  const handleAdminLogout = () => {
    localStorage.removeItem('adminLoggedIn');
    localStorage.removeItem('adminEmail');
    navigate('/admin');
  };

  // Real-time data fetching
  useEffect(() => {
    const unsubscribeList = [];
    
    // Fetch all emergency tickets
    const ticketsRef = dbRef(database, 'Location_tracking_system/emergency_tickets');
    const ticketsUnsubscribe = onValue(ticketsRef, (snapshot) => {
      const ticketsData = [];
      if (snapshot.exists()) {
        snapshot.forEach((childSnapshot) => {
          const ticketData = childSnapshot.val();
          ticketsData.push({
            id: childSnapshot.key,
            ...ticketData
          });
        });
      }
      ticketsData.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      setAllTickets(ticketsData);
      setActiveTickets(ticketsData.filter(ticket => ticket.status === 'active'));
    });
    unsubscribeList.push(ticketsUnsubscribe);
    
    // Fetch safety photos
    const photosRef = dbRef(database, 'Location_tracking_system/safety_photos');
    const photosUnsubscribe = onValue(photosRef, (snapshot) => {
      const photosData = [];
      if (snapshot.exists()) {
        snapshot.forEach((childSnapshot) => {
          const photoData = childSnapshot.val();
          photosData.push({
            id: childSnapshot.key,
            ...photoData
          });
        });
      }
      photosData.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      setSafetyPhotos(photosData);
    });
    unsubscribeList.push(photosUnsubscribe);
    
    // Fetch call logs
    const callLogsRef = dbRef(database, 'Location_tracking_system/call_logs');
    const callLogsUnsubscribe = onValue(callLogsRef, (snapshot) => {
      const callLogsData = [];
      if (snapshot.exists()) {
        snapshot.forEach((childSnapshot) => {
          const callData = childSnapshot.val();
          callLogsData.push({
            id: childSnapshot.key,
            ...callData
          });
        });
      }
      callLogsData.sort((a, b) => new Date(b.startTime) - new Date(a.startTime));
      setCallLogs(callLogsData);
    });
    unsubscribeList.push(callLogsUnsubscribe);
    
    // Fetch live locations
    const locationsRef = dbRef(database, 'Location_tracking_system/live_locations');
    const locationsUnsubscribe = onValue(locationsRef, (snapshot) => {
      const locationsData = [];
      if (snapshot.exists()) {
        snapshot.forEach((childSnapshot) => {
          const locationData = childSnapshot.val();
          locationsData.push({
            id: childSnapshot.key,
            ...locationData
          });
        });
      }
      locationsData.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      setLiveLocations(locationsData);
    });
    unsubscribeList.push(locationsUnsubscribe);
    
    setLoading(false);
    
    // Cleanup subscriptions
    return () => {
      unsubscribeList.forEach(unsubscribe => unsubscribe());
    };
  }, []);
  
  // Get active users with their latest safety status
  useEffect(() => {
    const activeUsersList = [];
    const userMap = new Map();
    
    // Collect active users from active tickets
    activeTickets.forEach(ticket => {
      if (!userMap.has(ticket.userId)) {
        userMap.set(ticket.userId, {
          userId: ticket.userId,
          userEmail: ticket.userEmail,
          ticketId: ticket.id,
          ticketCode: ticket.code,
          createdAt: ticket.createdAt,
          lastLocation: ticket.location,
          safetyMode: true
        });
      }
    });
    
    // Add latest location data
    liveLocations.forEach(location => {
      if (userMap.has(location.userId)) {
        const user = userMap.get(location.userId);
        if (!user.latestLocation || new Date(location.timestamp) > new Date(user.latestLocation.timestamp)) {
          user.latestLocation = location;
        }
      }
    });
    
    // Add latest safety photo data
    safetyPhotos.forEach(photo => {
      if (userMap.has(photo.userId)) {
        const user = userMap.get(photo.userId);
        if (!user.latestPhoto || new Date(photo.timestamp) > new Date(user.latestPhoto.timestamp)) {
          user.latestPhoto = photo;
        }
      }
    });
    
    setActiveUsers(Array.from(userMap.values()));
  }, [activeTickets, liveLocations, safetyPhotos]);

  // Real-time Alert Monitoring System
  useEffect(() => {
    // Monitor new safety photos
    if (safetyPhotos.length > 0 && selectedTicket) {
      const currentPhotoCount = safetyPhotos.filter(p => 
        p.ticketId === selectedTicket.id || 
        (p.userEmail === selectedTicket.userEmail && 
         new Date(p.timestamp) >= new Date(selectedTicket.createdAt))
      ).length;
      
      const lastCount = lastPhotoCount[selectedTicket.id] || 0;
      
      if (currentPhotoCount > lastCount) {
        const newPhoto = safetyPhotos
          .filter(p => 
            p.ticketId === selectedTicket.id || 
            (p.userEmail === selectedTicket.userEmail && 
             new Date(p.timestamp) >= new Date(selectedTicket.createdAt))
          )
          .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0];
        
        if (newPhoto && new Date(newPhoto.timestamp) > new Date() - 10000) { // Within last 10 seconds
          setNewPhotoAlert({
            message: `📷 NEW PHOTO: ${newPhoto.userEmail} uploaded safety photo`,
            photo: newPhoto,
            timestamp: new Date().toISOString()
          });
          
          // Auto-dismiss alert after 8 seconds
          setTimeout(() => setNewPhotoAlert(null), 8000);
        }
        
        setLastPhotoCount(prev => ({
          ...prev,
          [selectedTicket.id]: currentPhotoCount
        }));
      }
    }
    
    // Monitor new call logs
    if (callLogs.length > 0 && selectedTicket) {
      const currentCallCount = callLogs.filter(c => 
        c.ticketId === selectedTicket.id || 
        (c.userEmail === selectedTicket.userEmail && 
         new Date(c.startTime) >= new Date(selectedTicket.createdAt))
      ).length;
      
      const lastCount = lastCallCount[selectedTicket.id] || 0;
      
      if (currentCallCount > lastCount) {
        const newCall = callLogs
          .filter(c => 
            c.ticketId === selectedTicket.id || 
            (c.userEmail === selectedTicket.userEmail && 
             new Date(c.startTime) >= new Date(selectedTicket.createdAt))
          )
          .sort((a, b) => new Date(b.startTime) - new Date(a.startTime))[0];
        
        if (newCall && new Date(newCall.startTime) > new Date() - 10000) { // Within last 10 seconds
          setNewCallAlert({
            message: `📞 NEW CALL: ${newCall.callType?.toUpperCase()} - ${newCall.status?.toUpperCase()}`,
            call: newCall,
            timestamp: new Date().toISOString()
          });
          
          // Auto-dismiss alert after 8 seconds
          setTimeout(() => setNewCallAlert(null), 8000);
        }
        
        setLastCallCount(prev => ({
          ...prev,
          [selectedTicket.id]: currentCallCount
        }));
      }
    }
  }, [safetyPhotos, callLogs, selectedTicket, lastPhotoCount, lastCallCount]);

  // Global Alert Monitoring (for dashboard-wide notifications)
  useEffect(() => {
    console.log('🔍 Alert Monitor - Photos:', safetyPhotos.length, 'Calls:', callLogs.length);
    
    // Monitor global photo uploads
    if (safetyPhotos.length > 0) {
      const currentGlobalPhotoCount = safetyPhotos.length;
      const lastGlobalPhotoCount = localStorage.getItem('lastGlobalPhotoCount');
      
      console.log('📷 Photo Count Check:', {
        current: currentGlobalPhotoCount,
        last: lastGlobalPhotoCount,
        hasIncreased: lastGlobalPhotoCount && currentGlobalPhotoCount > parseInt(lastGlobalPhotoCount)
      });
      
      if (lastGlobalPhotoCount && currentGlobalPhotoCount > parseInt(lastGlobalPhotoCount)) {
        const newPhoto = safetyPhotos
          .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0];
        
        if (newPhoto && new Date(newPhoto.timestamp) > new Date() - 15000) { // Within last 15 seconds
          const alertMessage = `📷 NEW PHOTO: ${newPhoto.userEmail} uploaded safety photo`;
          
          setNewPhotoAlert({
            message: alertMessage,
            photo: newPhoto,
            timestamp: new Date().toISOString()
          });
          
          // Also show toast notification
          showToast(`NEW PHOTO from ${newPhoto.userEmail}`, 'photo');
          
          // Auto-dismiss alert after 8 seconds
          setTimeout(() => setNewPhotoAlert(null), 8000);
          
          console.log('🚨 PHOTO ALERT TRIGGERED:', alertMessage);
        }
      }
      
      localStorage.setItem('lastGlobalPhotoCount', currentGlobalPhotoCount.toString());
    }
    
    // Monitor global call logs
    if (callLogs.length > 0) {
      const currentGlobalCallCount = callLogs.length;
      const lastGlobalCallCount = localStorage.getItem('lastGlobalCallCount');
      
      console.log('📞 Call Count Check:', {
        current: currentGlobalCallCount,
        last: lastGlobalCallCount,
        hasIncreased: lastGlobalCallCount && currentGlobalCallCount > parseInt(lastGlobalCallCount)
      });
      
      if (lastGlobalCallCount && currentGlobalCallCount > parseInt(lastGlobalCallCount)) {
        const newCall = callLogs
          .sort((a, b) => new Date(b.startTime) - new Date(a.startTime))[0];
        
        if (newCall && new Date(newCall.startTime) > new Date() - 15000) { // Within last 15 seconds
          const alertMessage = `📞 NEW CALL: ${newCall.userEmail} - ${newCall.callType?.toUpperCase()} (${newCall.status?.toUpperCase()})`;
          
          setNewCallAlert({
            message: alertMessage,
            call: newCall,
            timestamp: new Date().toISOString()
          });
          
          // Also show toast notification
          showToast(`NEW CALL from ${newCall.userEmail}`, 'call');
          
          // Auto-dismiss alert after 8 seconds
          setTimeout(() => setNewCallAlert(null), 8000);
          
          console.log('🚨 CALL ALERT TRIGGERED:', alertMessage);
        }
      }
      
      localStorage.setItem('lastGlobalCallCount', currentGlobalCallCount.toString());
    }
  }, [safetyPhotos, callLogs]);
  
  // Utility functions
  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString();
  };

  // Show toast notification
  const showToast = (message, type = 'info') => {
    const toast = document.createElement('div');
    toast.className = `admin-toast toast-${type}`;
    toast.innerHTML = `
      <div class="toast-content">
        <span class="toast-icon">${type === 'photo' ? '📷' : '📞'}</span>
        <div class="toast-text">
          <strong>${message}</strong>
          <small>Admin Dashboard Alert</small>
        </div>
      </div>
    `;
    toast.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: ${type === 'photo' ? 'linear-gradient(135deg, #059669, #10b981)' : 'linear-gradient(135deg, #dc2626, #ef4444)'};
      color: white;
      padding: 1rem 1.5rem;
      border-radius: 12px;
      box-shadow: 0 8px 25px rgba(0,0,0,0.3);
      z-index: 9999;
      max-width: 350px;
      animation: slideInRight 0.5s ease-out;
    `;
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
      if (document.body.contains(toast)) {
        toast.remove();
      }
    }, 5000);
  };
  
  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };
  
  const getTimeSince = (dateString) => {
    const now = new Date();
    const then = new Date(dateString);
    const diffMs = now - then;
    const diffMins = Math.floor(diffMs / (1000 * 60));
    
    if (diffMins < 60) {
      return `${diffMins} minutes ago`;
    } else if (diffMins < 1440) {
      const hours = Math.floor(diffMins / 60);
      return `${hours} hours ago`;
    } else {
      const days = Math.floor(diffMins / 1440);
      return `${days} days ago`;
    }
  };
  
  const getNextCheckInCountdown = (user) => {
    if (!user.latestPhoto && !user.latestLocation) return 'No data';
    
    const photoTime = user.latestPhoto ? new Date(user.latestPhoto.timestamp) : null;
    const locationTime = user.latestLocation ? new Date(user.latestLocation.timestamp) : null;
    
    const latestTime = photoTime && locationTime ? 
      (photoTime > locationTime ? photoTime : locationTime) : 
      (photoTime || locationTime);
    
    if (!latestTime) return 'No data';
    
    const now = new Date();
    const diffMs = now - latestTime;
    const diffMins = Math.floor(diffMs / (1000 * 60));
    
    // Photo expected every 8 minutes, call every 10 minutes
    const nextPhoto = Math.max(0, 8 - (diffMins % 8));
    const nextCall = Math.max(0, 10 - (diffMins % 10));
    
    return { nextPhoto, nextCall };
  };

  // Emergency Call Interface Functions
  const initiateEmergencyCall = (ticket) => {
    setActiveCall({
      ticketId: ticket.id,
      ticketCode: ticket.code,
      userEmail: ticket.userEmail,
      userPhone: ticket.userPhone || 'Not provided',
      startTime: new Date().toISOString(),
      callId: `CALL-${Date.now()}`
    });
    setShowCallInterface(true);
    setVerificationData({
      ticketCode: '',
      issueDetails: '',
      photoInstructed: false,
      callNotes: ''
    });
    
    // Simulate SIP/VoIP call initiation
    console.log(`Initiating SIP call to user: ${ticket.userEmail}`);
    // In a real implementation, this would integrate with a SIP/VoIP service
  };

  // WhatsApp Audio Call Integration
  const initiateWhatsAppCall = (userPhone) => {
    if (!userPhone || userPhone === 'Not provided') {
      alert('❌ User phone number not available for WhatsApp call');
      return;
    }
    
    // Clean phone number (remove spaces, hyphens, etc.)
    const cleanPhone = userPhone.replace(/[^\d+]/g, '');
    
    // WhatsApp audio call URL - opens WhatsApp with the user ready for audio call
    const whatsappURL = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=🚨%20Emergency%20Response%20Team%20-%20Safety%20Check%20Call`;
    
    console.log('🟢 Opening WhatsApp for audio call:', cleanPhone);
    
    // Open WhatsApp in new tab/window (will open app on mobile)
    window.open(whatsappURL, '_blank');
    
    // Log the WhatsApp call attempt
    logCallStatus('whatsapp_initiated');
  };

  // Direct Phone Call Integration
  const initiateDirectCall = () => {
    // Admin phone number - this should be configured in your system
    const adminPhone = '+1234567890'; // Replace with actual admin phone number
    
    // Use tel: protocol to open native phone app
    const telURL = `tel:${adminPhone}`;
    
    console.log('📞 Initiating direct phone call to admin:', adminPhone);
    
    // This will open the phone app on mobile devices
    window.location.href = telURL;
    
    // Alternative method that works better on some devices
    const phoneLink = document.createElement('a');
    phoneLink.href = telURL;
    phoneLink.click();
  };

  const logCallStatus = async (status) => {
    if (!activeCall) return;
    
    const callLogData = {
      ...activeCall,
      endTime: new Date().toISOString(),
      status: status,
      duration: Math.floor((new Date() - new Date(activeCall.startTime)) / 1000),
      adminEmail: localStorage.getItem('adminEmail'),
      verificationData: verificationData,
      callMethod: status === 'whatsapp_initiated' ? 'WhatsApp Audio' : 'Traditional Call'
    };
    
    try {
      // Save to Firebase call logs
      const callLogRef = push(dbRef(database, 'Location_tracking_system/call_logs'));
      await set(callLogRef, callLogData);
      
      // Update ticket with call status
      const ticketUpdateRef = dbRef(database, `Location_tracking_system/emergency_tickets/${activeCall.ticketId}/lastCallStatus`);
      await set(ticketUpdateRef, {
        status: status,
        timestamp: new Date().toISOString(),
        callId: activeCall.callId
      });
      
      console.log('Call status logged:', status);
      setCallStatus(status);
      
      // Show verification form for successful calls
      if (status === 'answered') {
        setShowVerificationForm(true);
      } else {
        // Close call interface for missed/unreachable calls
        setTimeout(() => {
          setShowCallInterface(false);
          setActiveCall(null);
          setCallStatus(null);
        }, 2000);
      }
    } catch (error) {
      console.error('Error logging call status:', error);
    }
  };

  const completeVerification = async () => {
    if (!activeCall) return;
    
    try {
      // Save verification data to Firebase
      const verificationRef = dbRef(database, `Location_tracking_system/emergency_tickets/${activeCall.ticketId}/verification`);
      await set(verificationRef, {
        ...verificationData,
        completedAt: new Date().toISOString(),
        adminEmail: localStorage.getItem('adminEmail')
      });
      
      console.log('User verification completed');
      
      // Close all interfaces
      setShowVerificationForm(false);
      setShowCallInterface(false);
      setActiveCall(null);
      setCallStatus(null);
      setVerificationData({
        ticketCode: '',
        issueDetails: '',
        photoInstructed: false,
        callNotes: ''
      });
    } catch (error) {
      console.error('Error saving verification data:', error);
    }
  };

  // Incident Monitoring System Functions
  const openPhotoPreview = (photo) => {
    setSelectedPhoto({
      ...photo,
      timestamp: photo.timestamp || new Date().toISOString(),
      location: photo.location || { latitude: 'N/A', longitude: 'N/A', accuracy: 'N/A' }
    });
    setShowPhotoPreview(true);
  };

  const buildUserRoute = (ticketId) => {
    // Get all location data for this ticket
    const ticketLocations = liveLocations.filter(loc => loc.ticketId === ticketId);
    const sortedLocations = ticketLocations.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    
    const route = sortedLocations.map(loc => ({
      lat: loc.latitude,
      lng: loc.longitude,
      timestamp: loc.timestamp,
      accuracy: loc.accuracy
    }));
    
    // If no locations for this ticket, create mock route from ticket data
    if (route.length === 0 && selectedTicket && selectedTicket.location) {
      route.push({
        lat: selectedTicket.location.latitude,
        lng: selectedTicket.location.longitude,
        timestamp: selectedTicket.createdAt,
        accuracy: selectedTicket.location.accuracy || 'Unknown'
      });
    }
    
    setUserRoute(route);
    setShowRouteMap(true);
    console.log('Route data:', route);
  };

  const generateHeatmapData = (ticketId) => {
    const ticketLocations = liveLocations.filter(loc => loc.ticketId === ticketId);
    // Convert locations to heatmap format
    const heatmapPoints = ticketLocations.map(loc => ({
      location: { lat: loc.latitude, lng: loc.longitude },
      weight: 1
    }));
    
    setShowHeatmap(true);
    return heatmapPoints;
  };

  const checkForFinalClosure = (ticket) => {
    // Check if conditions for final closure are met
    const hasFinalCall = ticket.lastCallStatus && ticket.lastCallStatus.status === 'answered';
    const hasFinalOTP = ticket.finalOTPStatus && ticket.finalOTPStatus === 'verified';
    const hasVerification = ticket.verification && ticket.verification.ticketCode;
    
    // Generate report regardless of conditions to show current status
    generateCaseReport(ticket);
    setShowClosurePanel(true);
    
    console.log('Closure Status Check:', {
      hasFinalCall,
      hasFinalOTP,
      hasVerification,
      ticketStatus: ticket.status
    });
  };

  const generateCaseReport = async (ticket) => {
    // Ensure we're filtering by the correct ticket ID and handle multiple ID formats
    const ticketId = ticket.id || ticket.code;
    const ticketPhotos = safetyPhotos.filter(p => 
      p.ticketId === ticketId || 
      p.ticketCode === ticket.code || 
      p.userEmail === ticket.userEmail
    );
    const ticketCalls = callLogs.filter(c => 
      c.ticketId === ticketId || 
      c.ticketCode === ticket.code ||
      (c.userEmail === ticket.userEmail && Math.abs(new Date(c.startTime) - new Date(ticket.createdAt)) < 3600000) // Within 1 hour
    );
    const ticketLocations = liveLocations.filter(l => 
      l.ticketId === ticketId || 
      (l.userEmail === ticket.userEmail && Math.abs(new Date(l.timestamp) - new Date(ticket.createdAt)) < 3600000) // Within 1 hour
    );
    
    console.log('Generating report for ticket:', {
      ticketId: ticketId,
      ticketCode: ticket.code,
      userEmail: ticket.userEmail,
      photosFound: ticketPhotos.length,
      callsFound: ticketCalls.length,
      locationsFound: ticketLocations.length
    });
    
    const report = {
      ticketId: ticket.id,
      ticketCode: ticket.code,
      userEmail: ticket.userEmail,
      createdAt: ticket.createdAt,
      resolvedAt: ticket.resolvedAt || 'Ongoing',
      currentStatus: ticket.status || 'active',
      
      // Debug information
      debugInfo: {
        ticketId: ticketId,
        originalTicketId: ticket.id,
        ticketCode: ticket.code,
        userEmail: ticket.userEmail,
        createdAt: ticket.createdAt
      },
      
      // Incident Details
      incidentSummary: {
        initialLocation: ticket.location,
        finalLocation: ticketLocations[ticketLocations.length - 1] || ticket.location,
        totalDuration: Math.floor((new Date() - new Date(ticket.createdAt)) / (1000 * 60)), // minutes
        photosUploaded: ticketPhotos.length,
        callsAttempted: ticketCalls.length,
        locationUpdates: ticketLocations.length || 1
      },
      
      // Resolution Details
      resolutionDetails: {
        finalCallStatus: ticket.lastCallStatus || { status: 'pending', timestamp: null },
        otpVerification: ticket.finalOTPStatus || 'pending',
        verificationData: ticket.verification || { status: 'incomplete' },
        adminActions: ticketCalls,
        readyForClosure: checkClosureReadiness(ticket, ticketCalls)
      },
      
      // Safety Metrics
      safetyMetrics: {
        responseTime: ticketCalls.length > 0 ? 
          Math.floor((new Date(ticketCalls[0].startTime) - new Date(ticket.createdAt)) / (1000 * 60)) : 
          Math.floor((new Date() - new Date(ticket.createdAt)) / (1000 * 60)),
        totalDistance: calculateRouteDistance(userRoute),
        safetyScore: calculateSafetyScore(ticket),
        completionPercentage: calculateCompletionPercentage(ticket, ticketCalls, ticketPhotos)
      },
      
      generatedBy: localStorage.getItem('adminEmail'),
      generatedAt: new Date().toISOString()
    };
    
    setCaseReport(report);
    
    // Save report to Firebase
    try {
      const reportRef = push(dbRef(database, 'Location_tracking_system/case_reports'));
      await set(reportRef, report);
      console.log('Case report generated and saved');
    } catch (error) {
      console.error('Error saving case report:', error);
    }
  };

  const calculateRouteDistance = (route) => {
    if (route.length < 2) return 0;
    
    let totalDistance = 0;
    for (let i = 1; i < route.length; i++) {
      const prev = route[i - 1];
      const curr = route[i];
      
      // Haversine formula for distance calculation
      const R = 6371; // Earth's radius in km
      const dLat = (curr.lat - prev.lat) * Math.PI / 180;
      const dLng = (curr.lng - prev.lng) * Math.PI / 180;
      const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                Math.cos(prev.lat * Math.PI / 180) * Math.cos(curr.lat * Math.PI / 180) *
                Math.sin(dLng/2) * Math.sin(dLng/2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
      totalDistance += R * c;
    }
    
    return parseFloat(totalDistance.toFixed(2));
  };

  const calculateSafetyScore = (ticket) => {
    let score = 100;
    
    // Deduct points for delayed response
    const responseTime = ticket.firstCallTime ? 
      Math.floor((new Date(ticket.firstCallTime) - new Date(ticket.createdAt)) / (1000 * 60)) : 0;
    if (responseTime > 5) score -= Math.min(20, (responseTime - 5) * 2);
    
    // Add points for verification completion
    if (ticket.verification && ticket.verification.ticketCode) score += 10;
    if (ticket.verification && ticket.verification.issueDetails) score += 10;
    
    // Add points for photo uploads
    const photoCount = safetyPhotos.filter(p => p.ticketId === ticket.id).length;
    score += Math.min(10, photoCount * 2);
    
    return Math.max(0, Math.min(100, score));
  };

  // Get safety mode status based on ticket status
  const getSafetyMode = (ticket) => {
    if (!ticket) return 'Safe';
    return ticket.status === 'active' ? 'Emergency' : 'Safe';
  };

  // Force check for new alerts
  const forceAlertCheck = () => {
    console.log('🔄 Forcing alert check...');
    
    // Reset localStorage counters to trigger alerts on next update
    localStorage.removeItem('lastGlobalPhotoCount');
    localStorage.removeItem('lastGlobalCallCount');
    
    // Set current counts to trigger immediate comparison
    if (safetyPhotos.length > 0) {
      localStorage.setItem('lastGlobalPhotoCount', '0');
    }
    if (callLogs.length > 0) {
      localStorage.setItem('lastGlobalCallCount', '0');
    }
    
    showToast('🔄 Alert system refreshed - monitoring for new updates', 'info');
  };

  const checkClosureReadiness = (ticket, calls) => {
    const hasCall = calls.length > 0 && calls.some(c => c.status === 'answered');
    const hasVerification = ticket.verification && ticket.verification.ticketCode;
    const hasOTP = ticket.finalOTPStatus === 'verified';
    const isManuallyResolved = ticket.status === 'resolved' || ticket.status === 'closed';
    
    // A ticket is ready for closure if it has admin contact AND verification OR is manually resolved
    const ready = (hasCall && hasVerification) || hasOTP || isManuallyResolved;
    
    let completedSteps = 0;
    if (hasCall) completedSteps++;
    if (hasVerification) completedSteps++;
    if (hasOTP) completedSteps++;
    
    return {
      hasCall,
      hasVerification,
      hasOTP,
      isManuallyResolved,
      ready,
      percentage: Math.round((completedSteps / 3) * 100)
    };
  };

  const calculateCompletionPercentage = (ticket, calls, photos) => {
    let completed = 0;
    const total = 6;
    
    // Basic incident creation (always completed if ticket exists)
    if (ticket.createdAt) completed++; // Ticket created
    
    // Location tracking
    if (ticket.location && (ticket.location.latitude && ticket.location.longitude)) completed++; // Initial location
    
    // Safety documentation
    if (photos.length > 0) completed++; // Photos uploaded
    
    // Admin response
    if (calls.length > 0) completed++; // Calls attempted
    if (calls.some(c => c.status === 'answered')) completed++; // Call answered successfully
    
    // Verification process
    if (ticket.verification && ticket.verification.ticketCode) completed++; // Admin verification
    
    const percentage = Math.round((completed / total) * 100);
    
    console.log('Completion calculation:', {
      ticketCreated: !!ticket.createdAt,
      hasLocation: !!(ticket.location && ticket.location.latitude),
      photosCount: photos.length,
      callsCount: calls.length,
      callAnswered: calls.some(c => c.status === 'answered'),
      hasVerification: !!(ticket.verification && ticket.verification.ticketCode),
      completed,
      total,
      percentage
    });
    
    return percentage;
  };

  const closeFinalTicket = async (ticket) => {
    try {
      // Update ticket status to closed
      const ticketRef = dbRef(database, `Location_tracking_system/emergency_tickets/${ticket.id}`);
      await set(ticketRef, {
        ...ticket,
        status: 'closed',
        closedAt: new Date().toISOString(),
        closedBy: localStorage.getItem('adminEmail'),
        finalReport: caseReport?.id || null
      });
      
      // Close all modals
      setShowClosurePanel(false);
      setShowRouteMap(false);
      setShowHeatmap(false);
      setSelectedTicket(null);
      
      console.log('Ticket closed successfully');
    } catch (error) {
      console.error('Error closing ticket:', error);
    }
  };
  
  if (loading) {
    return (
      <div className="admin-dashboard loading">
        <div className="loading-spinner">
          <h2>🔄 Loading Admin Dashboard...</h2>
          <p>Fetching real-time emergency data...</p>
        </div>
      </div>
    );
  }
  
  return (
    <div className="admin-dashboard">
      <header className="admin-header">
        <div className="header-content">
          <h1>🚨 Emergency Response Admin Dashboard</h1>
          <div className="admin-stats">
            <div className="stat-card">
              <span className="stat-number">{activeTickets.length}</span>
              <span className="stat-label">Active Emergencies</span>
            </div>
            <div className="stat-card">
              <span className="stat-number">{activeUsers.length}</span>
              <span className="stat-label">Users in Safety Mode</span>
            </div>
            <div className="stat-card">
              <span className="stat-number">{callLogs.length}</span>
              <span className="stat-label">Total Calls</span>
            </div>
          </div>
          <div className="admin-actions">
            <button className="alert-refresh-btn" onClick={forceAlertCheck}>
              🔔 Refresh Alerts
            </button>
            <span className="admin-email">👨‍💼 {localStorage.getItem('adminEmail')}</span>
            <button className="admin-logout-btn" onClick={handleAdminLogout}>
              🚪 Logout
            </button>
          </div>
        </div>
      </header>
      
      <nav className="admin-tabs">
        <button 
          className={`tab-btn ${selectedTab === 'dashboard' ? 'active' : ''}`}
          onClick={() => setSelectedTab('dashboard')}
        >
          📊 Live Dashboard
        </button>
        <button 
          className={`tab-btn ${selectedTab === 'tickets' ? 'active' : ''}`}
          onClick={() => setSelectedTab('tickets')}
        >
          🎫 All Tickets
        </button>
        <button 
          className={`tab-btn ${selectedTab === 'photos' ? 'active' : ''}`}
          onClick={() => setSelectedTab('photos')}
        >
          📷 Photo Logs
        </button>
        <button 
          className={`tab-btn ${selectedTab === 'calls' ? 'active' : ''}`}
          onClick={() => setSelectedTab('calls')}
        >
          📞 Call Logs
        </button>
        <button 
          className={`tab-btn ${selectedTab === 'map' ? 'active' : ''}`}
          onClick={() => setSelectedTab('map')}
        >
          🗺️ Live GPS Map
        </button>
      </nav>
      
      <main className="admin-content">
        {/* Real-time Alert Notifications */}
        {newPhotoAlert && (
          <div className="alert-notification photo-alert">
            <div className="alert-content">
              <span className="alert-icon">📷</span>
              <div className="alert-text">
                <strong>{newPhotoAlert.message}</strong>
                <small>Just now • {formatDate(newPhotoAlert.timestamp)}</small>
              </div>
            </div>
            <button 
              className="alert-close-btn"
              onClick={() => setNewPhotoAlert(null)}
            >
              ✖️
            </button>
          </div>
        )}
        
        {newCallAlert && (
          <div className="alert-notification call-alert">
            <div className="alert-content">
              <span className="alert-icon">📞</span>
              <div className="alert-text">
                <strong>{newCallAlert.message}</strong>
                <small>Just now • {formatDate(newCallAlert.timestamp)}</small>
              </div>
            </div>
            <button 
              className="alert-close-btn"
              onClick={() => setNewCallAlert(null)}
            >
              ✖️
            </button>
          </div>
        )}

        {selectedTab === 'dashboard' && (
          <div className="dashboard-overview">
            <div className="active-emergencies">
              <h2>🚨 Active Emergency Tickets</h2>
              {activeTickets.length === 0 ? (
                <div className="no-emergencies">
                  <p>✅ No active emergencies at this time</p>
                </div>
              ) : (
                <div className="tickets-grid">
                  {activeTickets.map(ticket => (
                    <div key={ticket.id} className="emergency-card">
                      <div className="card-header">
                        <h3>{ticket.code}</h3>
                        <span className="status-active">ACTIVE</span>
                      </div>
                      <div className="card-content">
                        <div className="info-row">
                          <span className="label">👤 User:</span>
                          <span className="value">{ticket.userEmail}</span>
                        </div>
                        <div className="info-row">
                          <span className="label">📅 Created:</span>
                          <span className="value">{formatDate(ticket.createdAt)}</span>
                        </div>
                        <div className="info-row">
                          <span className="label">📍 Location:</span>
                          <span className="value">
                            {ticket.location ? 
                              `${ticket.location.latitude.toFixed(4)}, ${ticket.location.longitude.toFixed(4)}` :
                              'No location'
                            }
                          </span>
                        </div>
                        <div className="info-row">
                          <span className="label">⏱️ Time:</span>
                          <span className="value">{getTimeSince(ticket.createdAt)}</span>
                        </div>
                      </div>
                      <div className="card-actions">
                        <button 
                          className="emergency-call-btn"
                          onClick={() => initiateEmergencyCall(ticket)}
                        >
                          📞 Emergency Call
                        </button>
                        <button 
                          className="view-details-btn"
                          onClick={() => setSelectedTicket(ticket)}
                        >
                          👁️ View Details
                        </button>
                        {ticket.location && (
                          <a
                            href={`https://maps.google.com/?q=${ticket.location.latitude},${ticket.location.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="map-btn"
                          >
                            🗺️ Open Map
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            <div className="safety-monitoring">
              <h2>🛡️ Safety Monitoring Status</h2>
              {activeUsers.length === 0 ? (
                <div className="no-monitoring">
                  <p>No users currently in safety mode</p>
                </div>
              ) : (
                <div className="monitoring-grid">
                  {activeUsers.map(user => {
                    const countdown = getNextCheckInCountdown(user);
                    return (
                      <div key={user.userId} className="monitoring-card">
                        <div className="user-info">
                          <h4>{user.userEmail}</h4>
                          <p className="ticket-ref">Ticket: {user.ticketCode}</p>
                        </div>
                        <div className="monitoring-status">
                          <div className="countdown-timers">
                            {typeof countdown === 'object' ? (
                              <>
                                <div className="timer">
                                  <span className="timer-label">📷 Next Photo:</span>
                                  <span className="timer-value">{countdown.nextPhoto}m</span>
                                </div>
                                <div className="timer">
                                  <span className="timer-label">📞 Next Call:</span>
                                  <span className="timer-value">{countdown.nextCall}m</span>
                                </div>
                              </>
                            ) : (
                              <div className="timer-error">{countdown}</div>
                            )}
                          </div>
                          <div className="last-activity">
                            {user.latestPhoto && (
                              <p>📷 Last photo: {getTimeSince(user.latestPhoto.timestamp)}</p>
                            )}
                            {user.latestLocation && (
                              <p>📍 Last location: {getTimeSince(user.latestLocation.timestamp)}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
        
        {selectedTab === 'tickets' && (
          <div className="all-tickets-view">
            <h2>🎫 All Emergency Tickets</h2>
            <div className="tickets-table">
              {allTickets.map(ticket => (
                <div key={ticket.id} className={`ticket-row ${ticket.status}`}>
                  <div className="ticket-info">
                    <h4>{ticket.code}</h4>
                    <p className="user-email">{ticket.userEmail}</p>
                  </div>
                  <div className="ticket-status">
                    <span className={`status-badge ${ticket.status}`}>
                      {ticket.status.toUpperCase()}
                    </span>
                  </div>
                  <div className="ticket-time">
                    <p>Created: {formatDate(ticket.createdAt)}</p>
                    {ticket.resolvedAt && (
                      <p>Resolved: {formatDate(ticket.resolvedAt)}</p>
                    )}
                  </div>
                  <div className="ticket-actions">
                    <button 
                      className="view-btn"
                      onClick={() => setSelectedTicket(ticket)}
                    >
                      View
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        
        {selectedTab === 'photos' && (
          <div className="photos-view">
            <h2>📷 Safety Photo Logs</h2>
            <div className="photos-grid">
              {safetyPhotos.map(photo => (
                <div key={photo.id} className="photo-log-card">
                  <div className="photo-header">
                    <span className="user-email">{photo.userEmail}</span>
                    <span className="photo-time">{formatDate(photo.timestamp)}</span>
                  </div>
                  <img 
                    src={photo.photoData} 
                    alt="Safety Photo" 
                    className="safety-photo-preview"
                    onError={(e) => {
                      e.target.style.display = 'none';
                    }}
                  />
                  <div className="photo-details">
                    {photo.location && (
                      <div className="photo-location">
                        📍 {photo.location.latitude?.toFixed(6)}, {photo.location.longitude?.toFixed(6)}
                        <br />
                        🎯 Accuracy: {photo.location.accuracy?.toFixed(1)}m
                      </div>
                    )}
                    <div className="photo-actions">
                      <button 
                        className="preview-btn"
                        onClick={() => openPhotoPreview(photo)}
                      >
                        🔍 Detailed Preview
                      </button>
                      {photo.ticketId && (
                        <button 
                          className="route-btn"
                          onClick={() => buildUserRoute(photo.ticketId)}
                        >
                          🗺️ View Route
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        
        {selectedTab === 'calls' && (
          <div className="calls-view">
            <h2>📞 Emergency Call Logs</h2>
            <div className="calls-table">
              {callLogs.map(call => (
                <div key={call.id} className="call-log-row">
                  <div className="call-info">
                    <h4>{call.userEmail}</h4>
                    <p className="call-type">{call.callType?.replace('_', ' ').toUpperCase()}</p>
                  </div>
                  <div className="call-timing">
                    <p>Start: {formatDate(call.startTime)}</p>
                    {call.endTime && (
                      <>
                        <p>End: {formatDate(call.endTime)}</p>
                        <p>Duration: {formatDuration(call.duration || 0)}</p>
                      </>
                    )}
                  </div>
                  <div className="call-status">
                    <span className={`status ${call.status || 'pending'}`}>
                      {(call.status || 'pending').toUpperCase()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        
        {selectedTab === 'map' && (
          <div className="map-view">
            <h2>🗺️ Live GPS Tracking</h2>
            <div className="map-container">
              <div className="map-info">
                <p>Real-time locations of users in safety mode</p>
                <div className="location-list">
                  {liveLocations.slice(0, 10).map(location => (
                    <div key={location.id} className="location-item">
                      <span className="user">{location.userEmail}</span>
                      <span className="coords">
                        {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}
                      </span>
                      <span className="time">{getTimeSince(location.timestamp)}</span>
                      <a
                        href={`https://maps.google.com/?q=${location.latitude},${location.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="map-link"
                      >
                        🗺️ View
                      </a>
                    </div>
                  ))}
                </div>
              </div>
              <div className="map-placeholder">
                <h3>📍 Google Maps Integration</h3>
                <p>Live tracking map would be embedded here</p>
                <p>Showing latest {liveLocations.length} location updates</p>
              </div>
            </div>
          </div>
        )}
      </main>
      
      {/* Ticket Details Modal */}
      {selectedTicket && (
        <div className="modal-overlay" onClick={() => setSelectedTicket(null)}>
          <div className="modal ticket-details-modal" onClick={e => e.stopPropagation()}>
            <h2>🎫 Ticket Details: {selectedTicket.code}</h2>
            
            <div className="ticket-full-details">
              <div className="detail-section">
                <h3>📋 Basic Information</h3>
                <div className="details-grid">
                  <div className="detail-item">
                    <span className="label">User Email:</span>
                    <span className="value">{selectedTicket.userEmail}</span>
                  </div>
                  <div className="detail-item">
                    <span className="label">Status:</span>
                    <span className={`value status-${selectedTicket.status}`}>
                      {selectedTicket.status.toUpperCase()}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="label">Priority:</span>
                    <span className="value priority">{selectedTicket.priority?.toUpperCase()}</span>
                  </div>
                  <div className="detail-item">
                    <span className="label">Created:</span>
                    <span className="value">{formatDate(selectedTicket.createdAt)}</span>
                  </div>
                  {selectedTicket.resolvedAt && (
                    <div className="detail-item">
                      <span className="label">Resolved:</span>
                      <span className="value">{formatDate(selectedTicket.resolvedAt)}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Enhanced Incident Summary */}
              <div className="detail-section incident-summary">
                <h3>🎯 Incident Overview</h3>
                <div className="summary-grid">
                  <div className="summary-card">
                    <div className="summary-icon">📅</div>
                    <div className="summary-content">
                      <span className="summary-label">Duration</span>
                      <span className="summary-value">
                        {selectedTicket.resolvedAt ? 
                          Math.floor((new Date(selectedTicket.resolvedAt) - new Date(selectedTicket.createdAt)) / (1000 * 60)) + ' minutes' :
                          Math.floor((new Date() - new Date(selectedTicket.createdAt)) / (1000 * 60)) + ' minutes (ongoing)'
                        }
                      </span>
                    </div>
                  </div>
                  
                  <div className="summary-card">
                    <div className="summary-icon">📷</div>
                    <div className="summary-content">
                      <span className="summary-label">Photos</span>
                      <span className="summary-value">
                        {(() => {
                          const ticketPhotos = safetyPhotos.filter(p => 
                            p.ticketId === selectedTicket.id || 
                            (p.userEmail === selectedTicket.userEmail && 
                             new Date(p.timestamp) >= new Date(selectedTicket.createdAt))
                          );
                          return ticketPhotos.length;
                        })()} uploaded
                      </span>
                    </div>
                  </div>
                  
                  <div className="summary-card">
                    <div className="summary-icon">📞</div>
                    <div className="summary-content">
                      <span className="summary-label">Calls</span>
                      <span className="summary-value">
                        {(() => {
                          const ticketCalls = callLogs.filter(c => 
                            c.ticketId === selectedTicket.id || 
                            (c.userEmail === selectedTicket.userEmail && 
                             new Date(c.startTime) >= new Date(selectedTicket.createdAt))
                          );
                          return ticketCalls.length;
                        })()} attempted
                      </span>
                    </div>
                  </div>
                  
                  <div className="summary-card">
                    <div className="summary-icon">📍</div>
                    <div className="summary-content">
                      <span className="summary-label">Location Updates</span>
                      <span className="summary-value">
                        {liveLocations.filter(l => l.ticketId === selectedTicket.id).length || 1} recorded
                      </span>
                    </div>
                  </div>
                  
                  <div className="summary-card">
                    <div className="summary-icon">🛡️</div>
                    <div className="summary-content">
                      <span className="summary-label">Safety Mode</span>
                      <span className={`summary-value ${getSafetyMode(selectedTicket).toLowerCase()}-status`}>
                        {getSafetyMode(selectedTicket)}
                      </span>
                    </div>
                  </div>
                  
                  <div className="summary-card">
                    <div className="summary-icon">✅</div>
                    <div className="summary-content">
                      <span className="summary-label">Verification</span>
                      <span className="summary-value">
                        {selectedTicket.verification ? 'Completed' : 'Pending'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              
              {selectedTicket.location && (
                <div className="detail-section">
                  <h3>📍 Location Information</h3>
                  <div className="location-details">
                    <p>Latitude: {selectedTicket.location.latitude}</p>
                    <p>Longitude: {selectedTicket.location.longitude}</p>
                    <p>Accuracy: {selectedTicket.location.accuracy}m</p>
                    <a
                      href={`https://maps.google.com/?q=${selectedTicket.location.latitude},${selectedTicket.location.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="open-map-btn"
                    >
                      🗺️ Open in Google Maps
                    </a>
                  </div>
                </div>
              )}
              
              {selectedTicket.photoData && (
                <div className="detail-section">
                  <h3>📷 Emergency Photo</h3>
                  <div className="photo-section">
                    <img 
                      src={selectedTicket.photoData} 
                      alt="Emergency Photo" 
                      className="emergency-photo-full"
                    />
                    <p className="photo-name">{selectedTicket.photoName}</p>
                  </div>
                </div>
              )}
              
              <div className="detail-section">
                <h3>🎯 Incident Monitoring</h3>
                <div className="monitoring-actions">
                  <button 
                    className="monitoring-btn route-btn"
                    onClick={() => buildUserRoute(selectedTicket.id)}
                  >
                    🛣️ View User Route
                  </button>
                  <button 
                    className="monitoring-btn heatmap-btn"
                    onClick={() => generateHeatmapData(selectedTicket.id)}
                  >
                    🌡️ Location Heatmap
                  </button>
                  <button 
                    className="monitoring-btn closure-btn"
                    onClick={() => checkForFinalClosure(selectedTicket)}
                  >
                    📋 Check Closure Status
                  </button>
                </div>
              </div>
            </div>
            
            <div className="modal-footer">
              <button 
                className="back-to-dashboard-btn" 
                onClick={() => setSelectedTicket(null)}
              >
                ← Back to Dashboard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Emergency Call Interface Modal */}
      {showCallInterface && activeCall && (
        <div className="modal-overlay">
          <div className="modal call-interface-modal">
            <div className="call-header">
              <h2>📞 Emergency Call Interface</h2>
              <div className="call-info">
                <p><strong>Ticket:</strong> {activeCall.ticketCode}</p>
                <p><strong>User:</strong> {activeCall.userEmail}</p>
                <p><strong>Phone:</strong> {activeCall.userPhone}</p>
              </div>
            </div>
            
            <div className="call-controls">
              {!callStatus && (
                <>
                  <div className="calling-options">
                    <h3>📞 Choose Calling Method:</h3>
                    <div className="call-method-buttons">
                      <button 
                        className="call-method-btn whatsapp-btn"
                        onClick={() => initiateWhatsAppCall(activeCall.userPhone)}
                        disabled={!activeCall.userPhone || activeCall.userPhone === 'Not provided'}
                      >
                        🟢 WhatsApp Audio Call
                      </button>
                      <button 
                        className="call-method-btn admin-call-btn"
                        onClick={initiateDirectCall}
                      >
                        📞 Direct Admin Call
                      </button>
                    </div>
                    <div className="call-instructions">
                      <p className="instruction-text">
                        <span className="instruction-icon">💡</span>
                        <strong>WhatsApp:</strong> Opens WhatsApp for audio call to user
                      </p>
                      <p className="instruction-text">
                        <span className="instruction-icon">📱</span>
                        <strong>Direct Call:</strong> Opens phone app for admin emergency line
                      </p>
                    </div>
                  </div>
                  
                  <div className="status-buttons">
                    <h3>📋 Log Call Status:</h3>
                    <button 
                      className="status-btn answered-btn"
                      onClick={() => logCallStatus('answered')}
                    >
                      ✅ Answered
                    </button>
                    <button 
                      className="status-btn missed-btn"
                      onClick={() => logCallStatus('missed')}
                    >
                      ❌ Missed
                    </button>
                    <button 
                      className="status-btn unreachable-btn"
                      onClick={() => logCallStatus('not_reachable')}
                    >
                      📵 Not Reachable
                    </button>
                  </div>
                </>
              )}
              
              {callStatus && (
                <div className="status-result">
                  <h3>📊 Call Status: {callStatus.toUpperCase()}</h3>
                  {callStatus === 'answered' ? (
                    <p className="success-msg">✅ Call connected successfully! Proceed with verification.</p>
                  ) : (
                    <p className="warning-msg">⚠️ Call {callStatus}. Try again later or use alternative contact method.</p>
                  )}
                </div>
              )}
            </div>
            
            <button 
              className="close-call-btn"
              onClick={() => {
                setShowCallInterface(false);
                setActiveCall(null);
                setCallStatus(null);
              }}
            >
              ✖️ Close Call Interface
            </button>
          </div>
        </div>
      )}

      {/* User Verification Workflow Modal */}
      {showVerificationForm && activeCall && (
        <div className="modal-overlay">
          <div className="modal verification-modal">
            <div className="verification-header">
              <h2>🔍 User Verification Workflow</h2>
              <p className="instruction">📋 <strong>Instructions:</strong> Ask for Ticket Code and capture issue details</p>
            </div>
            
            <div className="verification-form">
              <div className="form-group">
                <label>🎫 Ticket Code from User:</label>
                <input
                  type="text"
                  value={verificationData.ticketCode}
                  onChange={(e) => setVerificationData({...verificationData, ticketCode: e.target.value})}
                  placeholder="Enter ticket code provided by user"
                  className="verification-input"
                />
                {verificationData.ticketCode === activeCall.ticketCode && (
                  <span className="verification-success">✅ Ticket code verified!</span>
                )}
              </div>
              
              <div className="form-group">
                <label>📝 Issue Details (via call):</label>
                <textarea
                  value={verificationData.issueDetails}
                  onChange={(e) => setVerificationData({...verificationData, issueDetails: e.target.value})}
                  placeholder="Capture detailed description of the emergency situation..."
                  className="verification-textarea"
                  rows="4"
                />
              </div>
              
              <div className="form-group">
                <label>📸 Photo Upload Instruction:</label>
                <div className="checkbox-group">
                  <input
                    type="checkbox"
                    id="photoInstructed"
                    checked={verificationData.photoInstructed}
                    onChange={(e) => setVerificationData({...verificationData, photoInstructed: e.target.checked})}
                  />
                  <label htmlFor="photoInstructed">✅ Instructed user to upload emergency photo</label>
                </div>
              </div>
              
              <div className="form-group">
                <label>📋 Call Notes:</label>
                <textarea
                  value={verificationData.callNotes}
                  onChange={(e) => setVerificationData({...verificationData, callNotes: e.target.value})}
                  placeholder="Additional notes from the call..."
                  className="verification-textarea"
                  rows="3"
                />
              </div>
            </div>
            
            <div className="verification-actions">
              <button 
                className="complete-verification-btn"
                onClick={completeVerification}
                disabled={!verificationData.ticketCode || !verificationData.issueDetails}
              >
                ✅ Complete Verification
              </button>
              <button 
                className="cancel-verification-btn"
                onClick={() => setShowVerificationForm(false)}
              >
                ❌ Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Preview Modal with Detailed Information */}
      {showPhotoPreview && selectedPhoto && (
        <div className="modal-overlay" onClick={() => setShowPhotoPreview(false)}>
          <div className="modal photo-preview-modal" onClick={e => e.stopPropagation()}>
            <div className="preview-header">
              <h2>📷 Incident Photo Details</h2>
            </div>
            
            <div className="preview-content">
              <div className="photo-display">
                <img 
                  src={selectedPhoto.photoData} 
                  alt="Incident Photo" 
                  className="full-size-photo"
                />
              </div>
              
              <div className="photo-metadata">
                <div className="metadata-grid">
                  <div className="metadata-item">
                    <span className="metadata-label">📅 Date & Time:</span>
                    <span className="metadata-value">{formatDate(selectedPhoto.timestamp)}</span>
                  </div>
                  <div className="metadata-item">
                    <span className="metadata-label">👤 User:</span>
                    <span className="metadata-value">{selectedPhoto.userEmail}</span>
                  </div>
                  <div className="metadata-item">
                    <span className="metadata-label">📍 GPS Coordinates:</span>
                    <span className="metadata-value">
                      {selectedPhoto.location.latitude !== 'N/A' ? 
                        `${selectedPhoto.location.latitude.toFixed(6)}, ${selectedPhoto.location.longitude.toFixed(6)}` :
                        'Location not available'
                      }
                    </span>
                  </div>
                  <div className="metadata-item">
                    <span className="metadata-label">🎯 GPS Accuracy:</span>
                    <span className="metadata-value">
                      {selectedPhoto.location.accuracy !== 'N/A' ? 
                        `±${selectedPhoto.location.accuracy.toFixed(1)} meters` :
                        'Not available'
                      }
                    </span>
                  </div>
                  <div className="metadata-item">
                    <span className="metadata-label">🎫 Ticket ID:</span>
                    <span className="metadata-value">{selectedPhoto.ticketId || 'Not associated'}</span>
                  </div>
                </div>
                
                {selectedPhoto.location.latitude !== 'N/A' && (
                  <div className="location-actions">
                    <a
                      href={`https://maps.google.com/?q=${selectedPhoto.location.latitude},${selectedPhoto.location.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="open-map-btn"
                    >
                      🗺️ Open Location in Maps
                    </a>
                  </div>
                )}
              </div>
            </div>
            
            <button 
              className="close-preview-btn"
              onClick={() => setShowPhotoPreview(false)}
            >
              ✖️ Close Preview
            </button>
          </div>
        </div>
      )}

      {/* User Route Map Modal */}
      {showRouteMap && (
        <div className="modal-overlay" onClick={() => setShowRouteMap(false)}>
          <div className="modal route-map-modal" onClick={e => e.stopPropagation()}>
            <div className="route-header">
              <h2>🛣️ User Movement Route</h2>
              <p className="route-info">📊 Total Points: {userRoute.length} | Distance: {calculateRouteDistance(userRoute)}km</p>
            </div>
            
            <div className="route-content">
              <div className="route-map-container">
                <div className="map-placeholder">
                  <div className="map-header">
                    <h3>📍 Interactive Route Map</h3>
                    <p className="map-subtitle">� Real-time location tracking visualization</p>
                  </div>
                  <div className="map-visual">
                    <div className="route-visualization">
                      <div className="route-path">
                        <div className="path-point start-point">🟢 Start</div>
                        <div className="path-line"></div>
                        <div className="path-point mid-point">🟡</div>
                        <div className="path-line"></div>
                        <div className="path-point end-point">🔴 Current</div>
                      </div>
                    </div>
                    <p className="integration-note">🗺️ Google Maps displays real route here</p>
                  </div>
                  <div className="route-stats">
                    <div className="stat-item">
                      <span className="stat-label">📍 Start Point:</span>
                      <span className="stat-value">
                        {userRoute.length > 0 ? 
                          `${userRoute[0].lat.toFixed(4)}, ${userRoute[0].lng.toFixed(4)}` :
                          'No data'
                        }
                      </span>
                    </div>
                    <div className="stat-item">
                      <span className="stat-label">🏁 End Point:</span>
                      <span className="stat-value">
                        {userRoute.length > 0 ? 
                          `${userRoute[userRoute.length-1].lat.toFixed(4)}, ${userRoute[userRoute.length-1].lng.toFixed(4)}` :
                          'No data'
                        }
                      </span>
                    </div>
                    <div className="stat-item">
                      <span className="stat-label">⏱️ Duration:</span>
                      <span className="stat-value">
                        {userRoute.length > 1 ? 
                          Math.floor((new Date(userRoute[userRoute.length-1].timestamp) - new Date(userRoute[0].timestamp)) / (1000 * 60)) + ' minutes' :
                          'No duration data'
                        }
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="route-timeline">
                <h4>📅 Movement Timeline</h4>
                <div className="timeline-list">
                  {userRoute.map((point, index) => (
                    <div key={index} className="timeline-item">
                      <span className="timeline-time">{formatDate(point.timestamp)}</span>
                      <span className="timeline-location">
                        📍 {point.lat.toFixed(4)}, {point.lng.toFixed(4)}
                      </span>
                      <span className="timeline-accuracy">±{point.accuracy?.toFixed(1)}m</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            
            <button 
              className="close-route-btn"
              onClick={() => setShowRouteMap(false)}
            >
              ✖️ Close Route View
            </button>
          </div>
        </div>
      )}

      {/* Location Heatmap Modal */}
      {showHeatmap && (
        <div className="modal-overlay" onClick={() => setShowHeatmap(false)}>
          <div className="modal heatmap-modal" onClick={e => e.stopPropagation()}>
            <div className="heatmap-header">
              <h2>🌡️ Location Density Heatmap</h2>
            </div>
            
            <div className="heatmap-content">
              <div className="heatmap-container">
                <div className="heatmap-header">
                  <h3>📊 Location Frequency Analysis</h3>
                  <p className="heatmap-subtitle">🔥 Activity density visualization</p>
                </div>
                <div className="heatmap-visual">
                  <div className="density-grid">
                    <div className="density-row">
                      <div className="density-cell low"></div>
                      <div className="density-cell medium"></div>
                      <div className="density-cell high"></div>
                      <div className="density-cell medium"></div>
                      <div className="density-cell low"></div>
                    </div>
                    <div className="density-row">
                      <div className="density-cell medium"></div>
                      <div className="density-cell high"></div>
                      <div className="density-cell high"></div>
                      <div className="density-cell high"></div>
                      <div className="density-cell medium"></div>
                    </div>
                    <div className="density-row">
                      <div className="density-cell low"></div>
                      <div className="density-cell medium"></div>
                      <div className="density-cell high"></div>
                      <div className="density-cell low"></div>
                      <div className="density-cell low"></div>
                    </div>
                  </div>
                  <p className="integration-note">📈 Real heatmap data displays here</p>
                </div>
                <div className="heatmap-legend">
                  <span className="legend-item">🟢 Low Activity</span>
                  <span className="legend-item">🟡 Medium Activity</span>
                  <span className="legend-item">🔴 High Activity</span>
                </div>
              </div>
            </div>
            
            <button 
              className="close-heatmap-btn"
              onClick={() => setShowHeatmap(false)}
            >
              ✖️ Close Heatmap
            </button>
          </div>
        </div>
      )}

      {/* Final Ticket Closure Panel */}
      {showClosurePanel && caseReport && (
        <div className="modal-overlay">
          <div className="modal closure-panel-modal">
            <div className="closure-header">
              <h2>📋 Ticket Status Analysis</h2>
              <p className="closure-subtitle">
                {caseReport.resolutionDetails.readyForClosure.ready ? 
                  '✅ Ready for closure - All conditions met' :
                  `⏳ Closure requirements: ${caseReport.resolutionDetails.readyForClosure.percentage}% | Overall progress: ${caseReport.safetyMetrics.completionPercentage}%`
                }
              </p>
              <p className="ticket-debug-info">
                📋 Ticket: {caseReport.ticketCode} | User: {caseReport.userEmail} | Status: {caseReport.currentStatus.toUpperCase()}
              </p>
            </div>
            
            <div className="closure-content">
              <div className="case-report-summary">
                <h3>📊 Case Report Summary</h3>
                
                <div className="report-grid">
                  <div className="report-section">
                    <h4>🎫 Ticket Information</h4>
                    <div className="report-item">
                      <span className="report-label">Ticket Code:</span>
                      <span className="report-value">{caseReport.ticketCode}</span>
                    </div>
                    <div className="report-item">
                      <span className="report-label">User:</span>
                      <span className="report-value">{caseReport.userEmail}</span>
                    </div>
                    <div className="report-item">
                      <span className="report-label">Duration:</span>
                      <span className="report-value">{caseReport.incidentSummary.totalDuration} minutes</span>
                    </div>
                  </div>
                  
                  <div className="report-section">
                    <h4>🛡️ Safety Metrics</h4>
                    <div className="report-item">
                      <span className="report-label">Safety Mode:</span>
                      <span className={`report-value ${getSafetyMode(selectedTicket).toLowerCase()}-mode`}>{getSafetyMode(selectedTicket)}</span>
                    </div>
                    <div className="report-item">
                      <span className="report-label">Response Time:</span>
                      <span className="report-value">{caseReport.safetyMetrics.responseTime} minutes</span>
                    </div>
                    <div className="report-item">
                      <span className="report-label">Distance Traveled:</span>
                      <span className="report-value">{caseReport.safetyMetrics.totalDistance} km</span>
                    </div>
                  </div>
                  
                  <div className="report-section">
                    <h4>📈 Activity Summary</h4>
                    <div className="report-item">
                      <span className="report-label">Photos Uploaded:</span>
                      <span className="report-value">{caseReport.incidentSummary.photosUploaded}</span>
                    </div>
                    <div className="report-item">
                      <span className="report-label">Calls Attempted:</span>
                      <span className="report-value">{caseReport.incidentSummary.callsAttempted}</span>
                    </div>
                    <div className="report-item">
                      <span className="report-label">Location Updates:</span>
                      <span className="report-value">{caseReport.incidentSummary.locationUpdates}</span>
                    </div>
                    <div className="report-item">
                      <span className="report-label">Overall Progress:</span>
                      <span className="report-value">{caseReport.safetyMetrics.completionPercentage}%</span>
                    </div>
                    <div className="report-item">
                      <span className="report-label">Final Status:</span>
                      <span className={`report-value status-${caseReport.currentStatus}`}>
                        {caseReport.currentStatus === 'resolved' || caseReport.currentStatus === 'closed' ? 
                          '✅ RESOLVED' :
                          caseReport.resolutionDetails.readyForClosure.ready ?
                            '⏳ READY FOR CLOSURE' :
                            '🔄 IN PROGRESS'
                        }
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="closure-actions">
              <button 
                className="close-ticket-btn"
                onClick={() => closeFinalTicket(selectedTicket)}
              >
                ✅ Close Ticket & Generate Final Report
              </button>
              <button 
                className="cancel-closure-btn"
                onClick={() => setShowClosurePanel(false)}
              >
                ❌ Cancel Closure
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminDashboard;