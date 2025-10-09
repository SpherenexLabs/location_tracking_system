import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { auth, database } from "./firebase";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { ref as dbRef, push, onValue, query, orderByChild, equalTo, get, set } from "firebase/database";
import "./UserHome.css";

const GOOGLE_MAPS_API_KEY = 'AIzaSyA5ReIwel6soo1uIWWRvAIdIubZQKnbjfc';

function UserHome() {
  const [showModal, setShowModal] = useState(false);
  const [ticketData, setTicketData] = useState({
    code: '',
    location: null,
    photo: null,
    status: 'creating'
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [userTickets, setUserTickets] = useState([]);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [userProfile, setUserProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  
  // Safety Monitoring States
  const [safetyMode, setSafetyMode] = useState(false);
  const [photoTimer, setPhotoTimer] = useState(480); // 8 minutes = 480 seconds
  const [callTimer, setCallTimer] = useState(600); // 10 minutes = 600 seconds
  const [locationTimer, setLocationTimer] = useState(60); // 60 seconds for location
  const [showPhotoAlert, setShowPhotoAlert] = useState(false);
  const [showCallAlert, setShowCallAlert] = useState(false);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [safetyPhotos, setSafetyPhotos] = useState([]);
  
  // Emergency Call Integration States
  const ADMIN_PHONE_NUMBER = '6361501365';
  const [callLogs, setCallLogs] = useState([]);
  const [currentCallStartTime, setCurrentCallStartTime] = useState(null);
  
  // OTP System States
  const [showOTPModal, setShowOTPModal] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [generatedOTP, setGeneratedOTP] = useState('');
  const [otpTicketId, setOtpTicketId] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState('');
  
  // Active Ticket Photo Alert States
  const [showActiveTicketAlert, setShowActiveTicketAlert] = useState(false);
  const [activeTicketId, setActiveTicketId] = useState(null);
  
  // Manual Update States
  const [isManualUpdating, setIsManualUpdating] = useState(false);

  // Fetch user's tickets and safety photos on component mount
  useEffect(() => {
    const fetchData = () => {
      if (!auth.currentUser) {
        setLoadingTickets(false);
        return;
      }

      // Fetch emergency tickets
      const ticketsRef = dbRef(database, 'Location_tracking_system/emergency_tickets');
      const ticketsUnsubscribe = onValue(ticketsRef, (snapshot) => {
        const ticketsData = [];
        if (snapshot.exists()) {
          snapshot.forEach((childSnapshot) => {
            const ticketData = childSnapshot.val();
            if (ticketData.userId === auth.currentUser.uid || 
                ticketData.userEmail === auth.currentUser.email) {
              ticketsData.push({
                id: childSnapshot.key,
                ...ticketData
              });
            }
          });
        }
        // Sort tickets: active first, then by creation date (newest first)
        ticketsData.sort((a, b) => {
          // Active tickets always come first
          if (a.status === 'active' && b.status !== 'active') return -1;
          if (b.status === 'active' && a.status !== 'active') return 1;
          
          // If both have same status, sort by creation date (newest first)
          return new Date(b.createdAt) - new Date(a.createdAt);
        });
        
        // Check for active tickets and show photo upload alert
        const activeTicket = ticketsData.find(ticket => ticket.status === 'active');
        if (activeTicket) {
          setActiveTicketId(activeTicket.id);
          setShowActiveTicketAlert(true);
        } else {
          setShowActiveTicketAlert(false);
          setActiveTicketId(null);
        }
        
        setUserTickets(ticketsData);
        setLoadingTickets(false);
      });

      // Fetch safety photos
      const safetyPhotosRef = dbRef(database, 'Location_tracking_system/safety_photos');
      const photosUnsubscribe = onValue(safetyPhotosRef, (snapshot) => {
        const photosData = [];
        if (snapshot.exists()) {
          snapshot.forEach((childSnapshot) => {
            const photoData = childSnapshot.val();
            if (photoData.userId === auth.currentUser.uid || 
                photoData.userEmail === auth.currentUser.email) {
              photosData.push({
                id: childSnapshot.key,
                ...photoData
              });
            }
          });
        }
        photosData.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        setSafetyPhotos(photosData);
      });

      return () => {
        ticketsUnsubscribe();
        photosUnsubscribe();
      };
    };

    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (user) {
        fetchData();
      } else {
        setUserTickets([]);
        setSafetyPhotos([]);
        setLoadingTickets(false);
      }
    });

    return unsubscribe;
  }, []);

  // Format date for display
  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString();
  };

  // Get status badge color
  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return '#e53e3e';
      case 'resolved': return '#38a169';
      case 'in-progress': return '#d69e2e';
      default: return '#718096';
    }
  };

  // Generate unique ticket code
  const generateTicketCode = () => {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substr(2, 5);
    return `EMR-${timestamp}-${random}`.toUpperCase();
  };

  // Get user's live location
  const getCurrentLocation = () => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation not supported'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            timestamp: new Date().toISOString()
          });
        },
        (error) => reject(error),
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );
    });
  };

  // Generate unique OTP code
  const generateOTP = () => {
    return Math.floor(100000 + Math.random() * 900000).toString();
  };

  // Emergency Call Functions
  const makeEmergencyCall = () => {
    const startTime = new Date().toISOString();
    setCurrentCallStartTime(startTime);
    
    // Create call log entry
    const callLogEntry = {
      userId: auth.currentUser?.uid,
      userEmail: auth.currentUser?.email,
      adminNumber: ADMIN_PHONE_NUMBER,
      startTime: startTime,
      callType: 'emergency_whatsapp',
      status: 'initiated'
    };
    
    // Save call log to Firebase
    push(dbRef(database, 'Location_tracking_system/call_logs'), callLogEntry);
    
    // Open WhatsApp call
    const whatsappURL = `https://wa.me/${ADMIN_PHONE_NUMBER}?text=🚨%20EMERGENCY%20CALL%20-%20This%20is%20an%20urgent%20safety%20call.%20User:%20${encodeURIComponent(auth.currentUser?.email || 'Unknown')}`;
    
    // Try to open WhatsApp, fallback to regular call
    try {
      window.open(whatsappURL, '_blank');
      showToast('📞 Opening WhatsApp call to admin...', 'info');
    } catch (error) {
      // Fallback to regular phone call
      window.location.href = `tel:${ADMIN_PHONE_NUMBER}`;
      showToast('📞 Opening phone call to admin...', 'info');
    }
    
    // Reset call alert
    setShowCallAlert(false);
    setCallTimer(600); // Reset timer
  };

  const endEmergencyCall = () => {
    if (!currentCallStartTime) return;
    
    const endTime = new Date().toISOString();
    const startTime = new Date(currentCallStartTime);
    const endTimeObj = new Date(endTime);
    const duration = Math.round((endTimeObj - startTime) / 1000); // Duration in seconds
    
    // Update call log with end time and duration
    const callLogUpdate = {
      userId: auth.currentUser?.uid,
      userEmail: auth.currentUser?.email,
      adminNumber: ADMIN_PHONE_NUMBER,
      startTime: currentCallStartTime,
      endTime: endTime,
      duration: duration,
      callType: 'emergency_whatsapp',
      status: 'completed'
    };
    
    // Save completed call log
    push(dbRef(database, 'Location_tracking_system/call_logs'), callLogUpdate);
    
    setCurrentCallStartTime(null);
    showToast(`📞 Call ended. Duration: ${Math.floor(duration / 60)}:${(duration % 60).toString().padStart(2, '0')}`, 'success');
  };

  // OTP System Functions
  const initiateTicketClosure = (ticketId) => {
    const otp = generateOTP();
    setGeneratedOTP(otp);
    setOtpTicketId(ticketId);
    setOtpCode('');
    setOtpError('');
    setShowOTPModal(true);
    
    // Save OTP to Firebase for admin verification
    push(dbRef(database, 'Location_tracking_system/otp_requests'), {
      ticketId: ticketId,
      userId: auth.currentUser?.uid,
      userEmail: auth.currentUser?.email,
      otp: otp,
      generatedAt: new Date().toISOString(),
      status: 'pending'
    });
    
    showToast(`🔐 OTP Generated: ${otp} (Share with admin for verification)`, 'info');
  };

  const validateOTPAndCloseTicket = async () => {
    if (!otpCode.trim()) {
      setOtpError('Please enter the OTP code');
      return;
    }
    
    if (otpCode.trim() !== generatedOTP) {
      setOtpError('Invalid OTP code. Please try again.');
      return;
    }
    
    setOtpLoading(true);
    setOtpError('');
    
    try {
      // Update ticket status to resolved
      const ticketRef = dbRef(database, `Location_tracking_system/emergency_tickets/${otpTicketId}`);
      const ticketSnapshot = await get(ticketRef);
      
      if (ticketSnapshot.exists()) {
        const ticketData = ticketSnapshot.val();
        const updatedTicketData = {
          ...ticketData,
          status: 'resolved',
          resolvedAt: new Date().toISOString(),
          otpVerified: true,
          resolvedBy: 'user_otp'
        };
        
        // Update the existing ticket using set instead of push
        await set(ticketRef, updatedTicketData);
        
        // Update OTP request status
        await push(dbRef(database, 'Location_tracking_system/otp_requests'), {
          ticketId: otpTicketId,
          userId: auth.currentUser?.uid,
          userEmail: auth.currentUser?.email,
          otp: generatedOTP,
          verifiedAt: new Date().toISOString(),
          status: 'verified'
        });
        
        setShowOTPModal(false);
        showToast('✅ Emergency ticket closed successfully!', 'success');
        
        // Stop safety mode if active
        if (safetyMode) {
          stopSafetyMode();
          showToast('🛡️ Safety mode deactivated - You are safe!', 'success');
        }
      } else {
        setOtpError('Ticket not found. Please try again.');
      }
    } catch (error) {
      setOtpError('Failed to close ticket. Please try again.');
      console.error('Error closing ticket:', error);
    }
    
    setOtpLoading(false);
  };

  // Handle photo capture/upload for emergency tickets
  const handlePhotoCapture = (event) => {
    const file = event.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setTicketData(prev => ({
          ...prev,
          photo: {
            file: file,
            dataUrl: e.target.result,
            name: file.name,
            size: file.size
          }
        }));
      };
      reader.readAsDataURL(file);
    }
  };

  // Create emergency ticket
  const createEmergencyTicket = async () => {
    setLoading(true);
    setError('');
    setSuccess('');
    
    try {
      const ticketCode = generateTicketCode();
      const location = await getCurrentLocation();
      
      if (!ticketData.photo) {
        throw new Error('Photo is required for emergency ticket');
      }
      
      const emergencyTicket = {
        code: ticketCode,
        userId: auth.currentUser?.uid,
        userEmail: auth.currentUser?.email,
        location: location,
        photoData: ticketData.photo.dataUrl,
        photoName: ticketData.photo.name,
        status: 'active',
        priority: 'high',
        createdAt: new Date().toISOString(),
        description: 'Emergency ticket created by user'
      };
      
      await push(dbRef(database, 'Location_tracking_system/emergency_tickets'), emergencyTicket);
      
      setSuccess(`Emergency ticket created successfully! Ticket Code: ${ticketCode}`);
      setTicketData({
        code: ticketCode,
        location: location,
        photo: ticketData.photo,
        status: 'submitted'
      });
      
    } catch (err) {
      setError(err.message || 'Failed to create emergency ticket');
    }
    
    setLoading(false);
  };

  // Open emergency modal
  const openEmergencyModal = () => {
    setShowModal(true);
    setError('');
    setSuccess('');
    setTicketData({
      code: '',
      location: null,
      photo: null,
      status: 'creating'
    });
  };

  // Close modal
  const closeModal = () => {
    setShowModal(false);
    setTicketData({ code: '', location: null, photo: null, status: 'creating' });
    setError('');
    setSuccess('');
  };

  // Logout functionality
  const navigate = useNavigate();
  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate('/login');
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  // Profile functionality
  const fetchUserProfile = async () => {
    if (!auth.currentUser) return;
    
    setLoadingProfile(true);
    try {
      const userRef = dbRef(database, `Location_tracking_system/users/${auth.currentUser.uid}`);
      const snapshot = await get(userRef);
      
      if (snapshot.exists()) {
        setUserProfile(snapshot.val());
      } else {
        setUserProfile(null);
      }
    } catch (error) {
      console.error('Error fetching user profile:', error);
    }
    setLoadingProfile(false);
  };

  const openProfileModal = () => {
    setShowProfileModal(true);
    fetchUserProfile();
  };

  const closeProfileModal = () => {
    setShowProfileModal(false);
    setUserProfile(null);
  };

  // Safety Monitoring Functions
  const startSafetyMode = () => {
    setSafetyMode(true);
    setPhotoTimer(480);
    setCallTimer(600);
    setLocationTimer(60);
  };

  const stopSafetyMode = () => {
    setSafetyMode(false);
    setShowPhotoAlert(false);
    setShowCallAlert(false);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const uploadSafetyPhoto = async (photoFile) => {
    if (!photoFile || !auth.currentUser) return;
    
    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const photoData = {
          userId: auth.currentUser.uid,
          userEmail: auth.currentUser.email,
          photoData: e.target.result,
          timestamp: new Date().toISOString(),
          location: currentLocation,
          type: 'safety_photo'
        };
        
        await push(dbRef(database, 'Location_tracking_system/safety_photos'), photoData);
        setPhotoTimer(480);
        setShowPhotoAlert(false);
        showToast('Safety photo uploaded successfully! ✅', 'success');
      };
      reader.readAsDataURL(photoFile);
    } catch (error) {
      showToast('Failed to upload safety photo ❌', 'error');
    }
  };

  // Handle photo upload for active ticket
  const handleActiveTicketPhotoUpload = async (file) => {
    if (!file || !activeTicketId || !auth.currentUser) return;
    
    try {
      const location = await getCurrentLocation();
      setCurrentLocation(location);
      
      const reader = new FileReader();
      reader.onload = async (e) => {
        const photoData = {
          userId: auth.currentUser.uid,
          userEmail: auth.currentUser.email,
          photoData: e.target.result,
          timestamp: new Date().toISOString(),
          location: location,
          type: 'active_ticket_photo',
          ticketId: activeTicketId,
          fileName: file.name
        };
        
        await push(dbRef(database, 'Location_tracking_system/safety_photos'), photoData);
        showToast('📷 Photo uploaded for active emergency! ✅', 'success');
        
        // Optionally hide the alert after successful upload
        setShowActiveTicketAlert(false);
        
        // Show it again after some time for continuous monitoring
        setTimeout(() => {
          if (activeTicketId) {
            setShowActiveTicketAlert(true);
          }
        }, 300000); // Show again after 5 minutes
      };
      reader.readAsDataURL(file);
    } catch (error) {
      showToast('Failed to upload photo for active ticket ❌', 'error');
    }
  };

  const updateLiveLocation = async () => {
    if (!safetyMode || !auth.currentUser) return;
    
    try {
      const location = await getCurrentLocation();
      setCurrentLocation(location);
      
      await push(dbRef(database, 'Location_tracking_system/live_locations'), {
        userId: auth.currentUser.uid,
        userEmail: auth.currentUser.email,
        ...location,
        timestamp: new Date().toISOString()
      });
      
    } catch (error) {
      console.error('Error updating location:', error);
    }
  };

  // Manual location and photo update (works without safety mode)
  const handleManualLocationPhotoUpdate = async () => {
    if (!auth.currentUser) {
      showToast('Please log in to update location/photo ❌', 'error');
      return;
    }

    if (isManualUpdating) {
      showToast('Update already in progress... ⏳', 'warning');
      return;
    }

    try {
      setIsManualUpdating(true);
      showToast('📍 Getting current location...', 'info');
      
      // Get current location
      const location = await getCurrentLocation();
      setCurrentLocation(location);
      
      showToast('📍 Saving location to database...', 'info');
      
      // Save location to Firebase
      await push(dbRef(database, 'Location_tracking_system/live_locations'), {
        userId: auth.currentUser.uid,
        userEmail: auth.currentUser.email,
        ...location,
        timestamp: new Date().toISOString(),
        type: 'manual_update'
      });
      
      showToast('📍 Location updated! Now select a photo...', 'success');
      
      // Trigger file input for photo
      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = 'image/*';
      fileInput.capture = 'environment';
      
      fileInput.onchange = async (e) => {
        const file = e.target.files[0];
        if (file) {
          showToast('📷 Uploading safety photo...', 'info');
          
          const reader = new FileReader();
          reader.onload = async (event) => {
            try {
              const photoData = {
                userId: auth.currentUser.uid,
                userEmail: auth.currentUser.email,
                photoData: event.target.result,
                timestamp: new Date().toISOString(),
                location: location,
                type: 'manual_safety_photo',
                fileName: file.name
              };
              
              await push(dbRef(database, 'Location_tracking_system/safety_photos'), photoData);
              showToast('✅ Location & Photo updated successfully!', 'success');
              setIsManualUpdating(false);
            } catch (error) {
              showToast('Failed to upload photo ❌', 'error');
              console.error('Photo upload error:', error);
              setIsManualUpdating(false);
            }
          };
          reader.readAsDataURL(file);
        } else {
          // User cancelled photo selection
          showToast('📍 Location updated (no photo selected)', 'success');
          setIsManualUpdating(false);
        }
      };
      
      // Handle case where user cancels file dialog
      fileInput.onclick = () => {
        setTimeout(() => {
          if (!fileInput.files.length) {
            setIsManualUpdating(false);
          }
        }, 1000);
      };
      
      fileInput.click();
      
    } catch (error) {
      showToast('Failed to update location ❌', 'error');
      console.error('Location update error:', error);
      setIsManualUpdating(false);
    }
  };

  const showToast = (message, type = 'info') => {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    
    document.body.appendChild(toast);
    setTimeout(() => toast.classList.add('toast-show'), 100);
    
    setTimeout(() => {
      toast.classList.remove('toast-show');
      setTimeout(() => document.body.removeChild(toast), 300);
    }, 4000);
  };

  const handlePhotoUpload = (event) => {
    const file = event.target.files[0];
    if (file) {
      uploadSafetyPhoto(file);
    }
  };

  // Safety Monitoring Timer Effect
  useEffect(() => {
    if (!safetyMode) return;
    
    const interval = setInterval(() => {
      setPhotoTimer(prev => {
        if (prev <= 1) {
          setShowPhotoAlert(true);
          showToast('📷 Time to upload safety photo! Click to upload.', 'warning');
          return 480;
        }
        return prev - 1;
      });
      
      setCallTimer(prev => {
        if (prev <= 1) {
          setShowCallAlert(true);
          makeEmergencyCall();
          showToast('📞 Emergency call initiated automatically!', 'error');
          return 600;
        }
        return prev - 1;
      });
      
      setLocationTimer(prev => {
        if (prev <= 1) {
          updateLiveLocation();
          return 60;
        }
        return prev - 1;
      });
    }, 1000);
    
    return () => clearInterval(interval);
  }, [safetyMode, currentLocation]);

  useEffect(() => {
    if (safetyMode) {
      updateLiveLocation();
    }
  }, [safetyMode]);

  return (
    <div className="user-home-dashboard">
      <header className="dashboard-header">
        <div className="header-content">
          <h1>Welcome to the User Home</h1>
          <div className="user-profile">
            <div className="user-info">
              <span className="user-email">👤 {auth.currentUser?.email}</span>
            </div>
            <button className="logout-btn" onClick={handleLogout}>
              🚪 Logout
            </button>
          </div>
        </div>
      </header>
      
      <main className="dashboard-main">
        <div className="dashboard-container">
          <div className="dashboard-actions">
            <button className="home-btn main-action" onClick={openEmergencyModal}>
              Create Emergency Alert
            </button>
            
            <div className="safety-controls">
              <button 
                className={`safety-btn ${safetyMode ? 'active' : ''}`} 
                onClick={safetyMode ? stopSafetyMode : startSafetyMode}
              >
                {safetyMode ? '🛑 Stop Safety Mode' : '🛡️ Start Safety Mode'}
              </button>
              
              {safetyMode && (
                <div className="safety-status">
                  <div className="timer-display">
                    <span className="timer-item">
                      📷 Photo: {formatTime(photoTimer)}
                    </span>
                    <span className="timer-item">
                      📞 Call: {formatTime(callTimer)}
                    </span>
                    <span className="timer-item">
                      📍 Location: {formatTime(locationTimer)}
                    </span>
                  </div>
                  
                  <div className="safety-actions">
                    <label className="photo-upload-btn">
                      📷 Upload Safety Photo
                      <input 
                        type="file" 
                        accept="image/*" 
                        capture="user" 
                        onChange={handlePhotoUpload}
                        style={{ display: 'none' }}
                      />
                    </label>
                    
                    <button 
                      className="emergency-call-btn"
                      onClick={makeEmergencyCall}
                    >
                      📞 Call Admin (WhatsApp)
                    </button>
                    
                    {currentCallStartTime && (
                      <button 
                        className="end-call-btn"
                        onClick={endEmergencyCall}
                      >
                        ❌ End Call
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Active Ticket Photo Upload Alert */}
            {showActiveTicketAlert && activeTicketId && (
              <div className="active-ticket-alert">
                <div className="alert-header">
                  <span className="alert-icon">🚨</span>
                  <span className="alert-title">ACTIVE EMERGENCY - Upload Photo</span>
                </div>
                <div className="alert-content">
                  <p>📷 Please upload a current photo for your active emergency ticket</p>
                  <p>📍 This helps our team monitor your safety status</p>
                  <div className="alert-actions">
                    <label className="upload-photo-btn">
                      📸 Upload Photo Now
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={(e) => {
                          if (e.target.files[0]) {
                            handleActiveTicketPhotoUpload(e.target.files[0]);
                          }
                        }}
                        style={{ display: 'none' }}
                      />
                    </label>
                    <button 
                      className="dismiss-alert-btn"
                      onClick={() => setShowActiveTicketAlert(false)}
                    >
                      ⏰ Remind Later
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="safety-tips">
              <h3>Safety Tips</h3>
              <ul>
                <li>Stay aware of your surroundings.</li>
                <li>Share your location with trusted contacts.</li>
                <li>Keep emergency numbers handy.</li>
              </ul>
              <img src="https://www.safetydetectives.com/wp-content/uploads/2025/04/womens-safety-research-27.png" alt="Safety Infographic" className="infographic" />
            </div>
            <button 
              className="home-btn" 
              style={{marginTop: 16}}
              onClick={handleManualLocationPhotoUpdate}
              disabled={isManualUpdating}
            >
              {isManualUpdating ? '⏳ Updating...' : '📍 Update Location/Photo'}
            </button>
            <button className="home-btn" onClick={openProfileModal}>See Profile</button>
          </div>
          
          <div className="tickets-section">
            <div className="tickets-header">
              <h2>Your Emergency Tickets & Safety Photos</h2>
              <button 
                className="refresh-btn" 
                onClick={() => window.location.reload()}
              >
                🔄 Refresh
              </button>
            </div>
            
            {loadingTickets ? (
              <div className="loading">
                <p>Loading tickets and photos...</p>
                <small>Current user: {auth.currentUser?.email || 'Not logged in'}</small>
              </div>
            ) : userTickets.length === 0 && safetyPhotos.length === 0 ? (
              <div className="no-tickets">
                <p>No emergency tickets or safety photos yet.</p>
                <p>Click "Create Emergency Alert" or start Safety Mode.</p>
                <small>Logged in as: {auth.currentUser?.email}</small>
              </div>
            ) : (
              <>
                
                
                {safetyPhotos.length > 0 && (
                  <div className="safety-photos-section">
                    <h3>🛡️ Safety Monitoring Photos</h3>
                    <div className="safety-photos-grid">
                      {safetyPhotos.slice(0, 6).map((photo) => (
                        <div key={photo.id} className="safety-photo-card">
                          <div className="photo-header">
                            <span className="photo-time">{formatDate(photo.timestamp)}</span>
                            <span className="photo-type">Safety Photo</span>
                          </div>
                          <img 
                            src={photo.photoData} 
                            alt="Safety Photo" 
                            className="safety-photo-img"
                            onError={(e) => {
                              e.target.style.display = 'none';
                            }}
                          />
                          {photo.location && (
                            <div className="photo-location">
                              📍 {photo.location.latitude?.toFixed(4)}, {photo.location.longitude?.toFixed(4)}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    {safetyPhotos.length > 6 && (
                      <p className="more-photos">+ {safetyPhotos.length - 6} more safety photos</p>
                    )}
                  </div>
                )}
                
                <div className="tickets-list">
                  {userTickets.map((ticket) => (
                    <div key={ticket.id} className={`ticket-card ${ticket.status}`}>
                      <div className="ticket-header">
                        <h3>🎫 {ticket.code}</h3>
                        <span 
                          className={`status-badge ${ticket.status}`}
                        >
                          {ticket.status === 'resolved' ? '✅ RESOLVED - SAFE' : 
                           ticket.status === 'active' ? '🚨 ACTIVE EMERGENCY' : 
                           ticket.status.toUpperCase()}
                        </span>
                      </div>
                      
                      <div className="ticket-details">
                        <div className="detail-row">
                          <span className="label">📅 Created:</span>
                          <span className="value">{formatDate(ticket.createdAt)}</span>
                        </div>
                        
                        {ticket.resolvedAt && (
                          <div className="detail-row">
                            <span className="label">✅ Resolved:</span>
                            <span className="value resolved-time">{formatDate(ticket.resolvedAt)}</span>
                          </div>
                        )}
                        
                        <div className="detail-row">
                          <span className="label">📍 Location:</span>
                          <span className="value">
                            {ticket.location ? (
                              <>
                                {ticket.location.latitude?.toFixed(6) || 'N/A'}, {ticket.location.longitude?.toFixed(6) || 'N/A'}
                                <br />
                                <small>Accuracy: {ticket.location.accuracy || 'N/A'}m</small>
                              </>
                            ) : 'Location not available'}
                          </span>
                        </div>
                        
                        <div className="detail-row">
                          <span className="label">⚡ Priority:</span>
                          <span className="value priority-high">{ticket.priority?.toUpperCase() || 'NORMAL'}</span>
                        </div>
                        
                        <div className="detail-row">
                          <span className="label">📝 Description:</span>
                          <span className="value">{ticket.description || 'No description available'}</span>
                        </div>
                        
                        {ticket.photoData && (
                          <div className="detail-row">
                            <span className="label">📷 Photo:</span>
                            <div className="photo-container">
                              <img 
                                src={ticket.photoData} 
                                alt={ticket.photoName || 'Emergency Photo'} 
                                className="ticket-photo"
                                onError={(e) => {
                                  e.target.style.display = 'none';
                                }}
                              />
                              <small>{ticket.photoName || 'Emergency Photo'}</small>
                            </div>
                          </div>
                        )}
                        
                        {ticket.location && ticket.location.latitude && ticket.location.longitude && (
                          <div className="detail-row">
                            <span className="label">🗺️ View on Map:</span>
                            <a 
                              href={`https://maps.google.com/?q=${ticket.location.latitude},${ticket.location.longitude}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="map-link"
                            >
                              Open in Google Maps
                            </a>
                          </div>
                        )}
                        
                        {ticket.status === 'active' && (
                          <div className="detail-row">
                            <span className="label">🔐 Close Ticket:</span>
                            <button
                              className="close-ticket-btn"
                              onClick={() => initiateTicketClosure(ticket.id)}
                            >
                              🏠 I'm Safe - Close Emergency Alert
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </main>

      {/* Emergency Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={(e) => e.target.className === 'modal-overlay' && closeModal()}>
          <div className="modal emergency-modal">
            <h2>🚨 Create Emergency Ticket</h2>
            
            {error && <div className="error-msg">{error}</div>}
            {success && <div className="success-msg">{success}</div>}
            
            {!success ? (
              <>
                <div className="ticket-step">
                  <h3>📍 Step 1: Location will be captured automatically</h3>
                  <p className="step-info">Your current location will be recorded when you submit the ticket.</p>
                </div>
                
                <div className="ticket-step">
                  <h3>📷 Step 2: Capture Photo (Required)</h3>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoCapture}
                    className="photo-input"
                    required
                  />
                  {ticketData.photo && (
                    <div className="photo-preview">
                      <img src={ticketData.photo.dataUrl} alt="Captured" className="preview-img" />
                      <p>✅ Photo captured: {ticketData.photo.name}</p>
                    </div>
                  )}
                </div>
                
                <div className="modal-actions">
                  <button 
                    className="submit-ticket-btn" 
                    onClick={createEmergencyTicket}
                    disabled={loading || !ticketData.photo}
                  >
                    {loading ? '🔄 Creating Ticket...' : '🚨 Submit Emergency Ticket'}
                  </button>
                  <button className="close-btn" onClick={closeModal}>Cancel</button>
                </div>
              </>
            ) : (
              <div className="ticket-success">
                <h3>✅ Ticket Created Successfully!</h3>
                <p><strong>Ticket Code:</strong> {ticketData.code}</p>
                <p><strong>Status:</strong> Active & Sent to Admin</p>
                <p><strong>Location:</strong> Captured ✓</p>
                <p><strong>Photo:</strong> Uploaded ✓</p>
                <button className="close-btn" onClick={closeModal}>Close</button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Profile Modal */}
      {showProfileModal && (
        <div className="modal-overlay" onClick={(e) => e.target.className === 'modal-overlay' && closeProfileModal()}>
          <div className="modal profile-modal">
            <h2>👤 User Profile</h2>
            
            {loadingProfile ? (
              <div className="loading">Loading profile...</div>
            ) : userProfile ? (
              <div className="profile-details">
                <div className="profile-row">
                  <span className="profile-label">📝 Name:</span>
                  <span className="profile-value">{userProfile.name || 'Not provided'}</span>
                </div>
                
                <div className="profile-row">
                  <span className="profile-label">📧 Email:</span>
                  <span className="profile-value">{userProfile.email || auth.currentUser?.email}</span>
                </div>
                
                <div className="profile-row">
                  <span className="profile-label">🎂 Age:</span>
                  <span className="profile-value">{userProfile.age || 'Not provided'}</span>
                </div>
                
                <div className="profile-row">
                  <span className="profile-label">⚧️ Gender:</span>
                  <span className="profile-value">{userProfile.gender || 'Not provided'}</span>
                </div>
                
                <div className="profile-row">
                  <span className="profile-label">📞 Contact:</span>
                  <span className="profile-value">{userProfile.contact || 'Not provided'}</span>
                </div>
                
                <div className="profile-row">
                  <span className="profile-label">🆔 Aadhar Number:</span>
                  <span className="profile-value">{userProfile.aadhar || 'Not provided'}</span>
                </div>
                
                {userProfile.govIdUrl && (
                  <div className="profile-row">
                    <span className="profile-label">📄 Government ID:</span>
                    <a 
                      href={userProfile.govIdUrl} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="gov-id-link"
                    >
                      View Document
                    </a>
                  </div>
                )}
              </div>
            ) : (
              <div className="no-profile">
                <p>No profile information found.</p>
                <p>Please complete your registration.</p>
              </div>
            )}
            
            <button className="close-btn" onClick={closeProfileModal}>Close</button>
          </div>
        </div>
      )}

      {/* OTP Modal */}
      {showOTPModal && (
        <div className="modal-overlay" onClick={(e) => e.target.className === 'modal-overlay' && setShowOTPModal(false)}>
          <div className="modal otp-modal">
            <h2>🔐 Verify Safety & Close Emergency</h2>
            
            <div className="otp-info">
              <p><strong>Generated OTP:</strong> <span className="otp-code-display">{generatedOTP}</span></p>
              <p className="otp-instructions">
                📱 Share this OTP with the admin for verification, then enter it below to confirm you are safe.
              </p>
            </div>

            {otpError && <div className="error-msg">{otpError}</div>}
            
            <div className="otp-input-section">
              <label htmlFor="otpInput" className="otp-label">Enter OTP to Close Emergency:</label>
              <input
                id="otpInput"
                type="text"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="Enter 6-digit OTP"
                className="otp-input"
                maxLength="6"
                disabled={otpLoading}
              />
            </div>
            
            <div className="modal-actions">
              <button 
                className="verify-otp-btn" 
                onClick={validateOTPAndCloseTicket}
                disabled={otpLoading || !otpCode.trim()}
              >
                {otpLoading ? '🔄 Verifying...' : '✅ Verify OTP & Close Emergency'}
              </button>
              <button 
                className="close-btn" 
                onClick={() => setShowOTPModal(false)}
                disabled={otpLoading}
              >
                Cancel
              </button>
            </div>
            
            <div className="otp-help">
              <small>
                <strong>Admin Contact:</strong> +91 {ADMIN_PHONE_NUMBER}
                <br />
                If you need help, use the emergency call button to contact admin directly.
              </small>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default UserHome;