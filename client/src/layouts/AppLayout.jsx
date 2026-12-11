import { refreshApplication } from '../app/applicationRefresh.js';
import { BrandLogo } from '../components/BrandLogo.jsx';
import {
  AssessmentOutlined as Assessment,
  AccountBalanceWalletOutlined as Recovery,
  DarkModeOutlined,
  LightModeOutlined,
  DashboardOutlined as Dashboard,
  HistoryOutlined as History,
  Logout,
  Menu,
  ChevronLeftRounded,
  ChevronRightRounded,
  NotificationsNoneRounded,
  SearchRounded,
  RefreshRounded,
  PeopleOutlined as People,
  PersonOutlined as Person,
  SchoolOutlined as School,
  SettingsOutlined as Settings,
  WorkspacesOutlined as Workspaces,
  CheckCircleOutlineRounded as Placed,
} from '@mui/icons-material';
import {
  AppBar,
  Backdrop,
  Badge,
  CircularProgress,
  Breadcrumbs,
  InputAdornment,
  TextField,
  Box,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu as MuiMenu,
  MenuItem,
  Stack,
  Toolbar,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../app/AuthContext.jsx';
import { useColorMode } from '../app/ColorModeContext.jsx';
import { apiClient } from '../services/apiClient.js';
const drawerWidth = 276;
const expandedSidebarWidth = 256;
const adminItems = [
  ['/dashboard', 'Naukri Dashboard', <Dashboard key="dashboard" />],
  ['/students', 'Candidates', <School key="students" />],
  ['/assign-candidates', 'Unassigned Students', <People key="assign" />],
  ['/placed-students', 'Placed candidates', <Placed key="placed" />],
  ['/history', 'Application history', <History key="history" />],
  ['/reports', 'Application reports', <Assessment key="reports" />],
  ['/technologies', 'Technologies', <Workspaces key="technologies" />],
  ['/users', 'Users', <People key="users" />],
  ['/bd-recovery', 'BD Recovery', <Recovery key="recovery" />],
];
const studentItems = [
  ['/dashboard', 'Dashboard', <Dashboard key="dashboard" />],
  ['/my-profile', 'My profile', <Person key="profile" />],
  ['/history', 'My history', <History key="history" />],
];
export function AppLayout() {
  const { user, logout } = useAuth();
  const { mode, toggleMode } = useColorMode();
  const mobile = useMediaQuery((theme) => theme.breakpoints.down('lg'));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem('smartapply-sidebar-collapsed') === 'true',
  );
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const sidebarWidth = collapsed ? 88 : expandedSidebarWidth;
  const [anchor, setAnchor] = useState(null);
  const [notificationAnchor, setNotificationAnchor] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const navigate = useNavigate();
  const location = useLocation();
  const dashboard = ['/dashboard', '/analytics', '/bd-dashboard'].includes(location.pathname);
  const dashboardMode = new URLSearchParams(location.search).get('view') === 'recovery' ? 'recovery' : 'naukri';
  const showWorkspaceSearch = user.role !== 'student' && user.role !== 'bd_recovery' && dashboardMode !== 'recovery' && !['/bd-dashboard', '/bd-recovery'].includes(location.pathname);
  const compactSidebar = collapsed && !mobile;
  const accountName = user.name?.trim() || user.email?.trim() || 'User';
  const accountInitial = Array.from(accountName)[0].toLocaleUpperCase();
  useEffect(() => {
    if (user.role !== 'staff') return undefined;
    let active = true;
    const loadNotifications = async () => {
      try {
        const response = await apiClient.get('/notifications');
        if (active) {
          setNotifications(response.data.data.items || []);
          setUnreadNotifications(response.data.data.unreadCount || 0);
        }
      } catch { /* Keep the workspace usable if notifications are temporarily unavailable. */ }
    };
    loadNotifications();
    const timer = window.setInterval(loadNotifications, 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [user.role]);
  const items =
    user.role === 'bd_recovery'
      ? [ ['/bd-dashboard', 'Dashboard', <Dashboard key="dashboard" />], ['/bd-recovery', 'BD Recovery', <Recovery key="recovery" />] ]
      : user.role === 'admin'
        ? adminItems
        : user.role === 'staff'
        ? adminItems.filter(([to]) => !['/users', '/reports', '/bd-recovery', '/assign-candidates', '/placed-students'].includes(to))
        : studentItems;
  const activeTitle =
    location.pathname === '/assign-candidates'
      ? 'Unassigned Students'
      : location.pathname === '/placed-students'
        ? 'Placed Candidates'
      : items.find(([to]) => location.pathname.startsWith(to))?.[1] ||
        (location.pathname === '/settings' ? 'Security' : 'SmartTracker');
  const drawer = (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        p: compactSidebar ? 1 : 2,
      }}
    >
      <Toolbar
        disableGutters
        sx={{
          px: 0.5,
          minHeight: '72px !important',
        }}
      >
        <Stack
          direction="row"
          sx={{
            alignItems: 'center',
            gap: 1.4,
          }}
        >
          <BrandLogo size={48} />
          <Box className="sidebar-copy">
            <Typography
              sx={{
                fontWeight: 850,
                letterSpacing: '-.02em',
              }}
            >
              SmartTracker
            </Typography>
            <Typography
              variant="caption"
              sx={{
                color: 'text.secondary',
              }}
            >
              Your placement workspace
            </Typography>
          </Box>
        </Stack>
      </Toolbar>
      <Typography
        className="sidebar-copy"
        variant="overline"
        sx={{
          px: 1.5,
          pt: 2,
          pb: 1,
          color: 'text.secondary',
          fontSize: 10,
          fontWeight: 800,
          letterSpacing: '.14em',
          whiteSpace: 'nowrap',
        }}
      >
        Workspace
      </Typography>
      <List
        component="div"
        sx={{
          p: 0,
        }}
      >
        {items.map(([to, label, icon]) => (
          <Box key={to}>
          <Tooltip title={compactSidebar ? label : ''} placement="right" arrow disableInteractive enterDelay={150}>
          <ListItemButton
            aria-label={label}
            component={NavLink}
            to={to}
            selected={location.pathname.startsWith(to)}
            onClick={() => setDrawerOpen(false)}
            sx={{
              borderRadius: '14px',
              position: 'relative',
              my: 0.75,
              minHeight: 48,
              px: compactSidebar ? 2 : 1.5,
              color: 'text.secondary',
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
              '& .MuiListItemIcon-root': {
                color: 'inherit',
                minWidth: 36,
                '& svg': {
                  fontSize: 21,
                },
                transition: 'color 0.2s',
              },
              '& .MuiListItemText-primary': {
                fontSize: 14,
                fontWeight: 650,
              },
              '&:hover': {
                bgcolor: (theme) =>
                  theme.palette.mode === 'light'
                    ? 'rgba(100, 45, 255, 0.08)'
                    : 'rgba(167, 139, 250, 0.12)',
                color: 'primary.main',
                '& .MuiListItemIcon-root': {
                  color: 'primary.main',
                },
              },
              '&.Mui-selected': {
                color: 'primary.main',
                background: (theme) =>
                  theme.palette.mode === 'light'
                    ? 'linear-gradient(120deg, rgba(255,255,255,.98), rgba(229,220,255,.78))'
                    : 'linear-gradient(120deg, rgba(110,72,233,.30), rgba(167,139,250,.08))',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,.55), 0 6px 18px rgba(82,46,173,.10)',
                '&::after': {
                  display: compactSidebar ? 'none' : 'block',
                  content: '""',
                  position: 'absolute',
                  right: 12,
                  width: 5,
                  height: 5,
                  borderRadius: '50%',
                  bgcolor: 'primary.main',
                },
                '&:hover': {
                  bgcolor: 'action.selected',
                },
              },
            }}
          >
            <ListItemIcon>{icon}</ListItemIcon>
            <ListItemText className="sidebar-copy" primary={label} />
          </ListItemButton>
          </Tooltip>
          {(user.role === 'admin' || user.role === 'bd_recovery') && to === '/bd-recovery' && location.pathname.startsWith('/bd-recovery') && !compactSidebar && (
            <List dense disablePadding sx={{ pl: 3, pb: 0.5 }}>
              {[
                ...(user.role === 'admin' || user.recoveryAlerts ? [['alerts', 'Alert Log', <NotificationsNoneRounded key="alerts" />]] : []),
                ...(user.role === 'admin' ? [['settings', 'BD Recovery Settings', <Settings key="settings" />]] : []),
              ].map(([section, childLabel, childIcon]) => (
                <ListItemButton
                  key={section}
                  component={NavLink}
                  to={`/bd-recovery?section=${section}`}
                  selected={new URLSearchParams(location.search).get('section') === section}
                  onClick={() => setDrawerOpen(false)}
                  sx={{ minHeight: 38, borderRadius: 2, my: 0.35, pl: 1.5, '& .MuiListItemIcon-root': { minWidth: 30, color: 'inherit' }, '& .MuiSvgIcon-root': { fontSize: 18 }, '& .MuiListItemText-primary': { fontSize: 12, fontWeight: 600 } }}
                >
                  <ListItemIcon>{childIcon}</ListItemIcon>
                  <ListItemText primary={childLabel} />
                </ListItemButton>
              ))}
            </List>
          )}
          </Box>
        ))}
      </List>
      <Box
        sx={{
          flex: 1,
        }}
      />
      <Tooltip title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
        <IconButton
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={() =>
            setCollapsed((current) => {
              localStorage.setItem('smartapply-sidebar-collapsed', String(!current));
              return !current;
            })
          }
          sx={{
            display: {
              xs: 'none',
              lg: 'flex',
            },
            alignSelf: compactSidebar ? 'center' : 'flex-end',
            mb: 1,
          }}
        >
          {collapsed ? <ChevronRightRounded /> : <ChevronLeftRounded />}
        </IconButton>
      </Tooltip>
      <Box
        className="sidebar-card"
        sx={{
          mx: 0.5,
          mb: 1.5,
          p: 2,
          borderRadius: '18px',
          bgcolor: (theme) =>
            theme.palette.mode === 'light' ? 'rgba(255,255,255,.58)' : 'rgba(167,139,250,.06)',
          backdropFilter: 'blur(16px)',
          border: '1px solid',
          borderColor: (theme) =>
            theme.palette.mode === 'light'
              ? 'rgba(100, 45, 255, 0.16)'
              : 'rgba(255, 255, 255, 0.08)',
          whiteSpace: 'nowrap',
        }}
      >
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{
            fontSize: 10,
            letterSpacing: '.12em',
            fontWeight: 700,
          }}
        >
          YOUR ACCOUNT
        </Typography>
        <Typography
          variant="body2"
          sx={{
            fontWeight: 800,
            mt: 0.4,
          }}
          noWrap
        >
          {user.name}
        </Typography>
        <Typography
          variant="caption"
          sx={{
            color: 'primary.main',
            fontWeight: 700,
            textTransform: 'capitalize',
          }}
        >
          {user.role === 'admin' ? 'Super admin' : user.role} account
        </Typography>
      </Box>
      <Divider
        sx={{
          mb: 1,
        }}
      />
      <List
        component="div"
        sx={{
          p: 0,
        }}
      >
        <ListItemButton
          component={NavLink}
          to="/settings"
          aria-label="Security & settings"
          selected={location.pathname === '/settings'}
          onClick={() => setDrawerOpen(false)}
          sx={{
            borderRadius: 2.5,
            color: 'text.secondary',
            '&:hover': {
              bgcolor: (theme) =>
                theme.palette.mode === 'light'
                  ? 'rgba(100, 45, 255, 0.08)'
                  : 'rgba(167, 139, 250, 0.12)',
              color: 'primary.main',
              '& .MuiListItemIcon-root': {
                color: 'primary.main',
              },
            },
          }}
        >
          <ListItemIcon>
            <Settings />
          </ListItemIcon>
          <ListItemText
            className="sidebar-copy"
            primary="Security & settings"
            slotProps={{
              primary: {
                sx: {
                  fontSize: 13,
                  fontWeight: 600,
                },
              },
            }}
          />
        </ListItemButton>
      </List>
    </Box>
  );
  const handleLogout = async () => {
    await logout();
    navigate('/login', {
      replace: true,
    });
  };
  return (
    <Box
      sx={{
        display: 'flex',
        minHeight: '100dvh',
      }}
    >
      <Backdrop
        open={refreshing}
        sx={{ zIndex: (theme) => theme.zIndex.modal + 1, bgcolor: (theme) => theme.palette.mode === 'light' ? 'rgba(255,255,255,.55)' : 'rgba(12,26,46,.55)' }}
      >
        <CircularProgress aria-label="Refreshing application" />
      </Backdrop>
      <AppBar
        position="fixed"
        color="inherit"
        elevation={0}
        sx={{
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: (theme) =>
            theme.palette.mode === 'light' ? 'rgba(255, 255, 255, 0.68)' : 'rgba(12, 14, 39, 0.82)',
          backdropFilter: 'blur(24px) saturate(190%)',
          WebkitBackdropFilter: 'blur(24px) saturate(190%)',
          boxShadow: (theme) =>
            theme.palette.mode === 'light'
              ? '0 8px 26px -8px rgba(68, 45, 132, 0.16)'
              : '0 8px 32px 0 rgba(0, 0, 0, 0.35)',
          top: 16,
          right: {
            xs: 12,
            lg: 20,
          },
          borderRadius: '18px',
          width: {
            xs: 'calc(100% - 24px)',
            lg: `calc(100% - ${sidebarWidth + 56}px)`,
          },
          ml: {
            lg: `${sidebarWidth}px`,
          },
        }}
      >
        <Toolbar
          sx={{
            px: {
              xs: 1,
              sm: 2,
            },
            minHeight: {
              xs: 64,
              lg: 72,
            },
          }}
        >
          <IconButton
            aria-label="Open navigation"
            onClick={() => setDrawerOpen(true)}
            sx={{
              display: {
                lg: 'none',
              },
              mr: 1,
            }}
          >
            <Menu />
          </IconButton>
          <Box
            sx={{
              flex: 1,
              minWidth: 0,
            }}
          >
            <Typography
              component="div"
              sx={{
                fontWeight: 850,
                letterSpacing: '-.02em',
                fontSize: '1.15rem',
              }}
              noWrap
            >
              {dashboard ? (
                <Breadcrumbs
                  separator="/"
                  aria-label="Breadcrumb"
                  sx={{
                    '& .MuiTypography-root': {
                      fontSize: 12,
                    },
                  }}
                >
                  <Typography color="text.secondary">Workspace</Typography>
                  <Typography
                    sx={{
                      fontWeight: 650,
                    }}
                  >
                    {activeTitle}
                  </Typography>
                </Breadcrumbs>
              ) : (
                activeTitle
              )}
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                display: {
                  xs: 'none',
                  sm: 'block',
                },
                fontWeight: 600,
              }}
            >
              {new Date().toLocaleDateString(undefined, {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
            </Typography>
          </Box>
          {showWorkspaceSearch && (
            <Box
              component="form"
              onSubmit={(event) => {
                event.preventDefault();
                const query = encodeURIComponent(search.trim());
                if (!query) return;
                navigate(user.role === 'bd_recovery'
                  ? `/bd-recovery?search=${query}`
                  : `/students?view=list&search=${query}`);
                setSearch('');
              }}
              sx={{
                width: {
                  sm: 220,
                  xl: 340,
                },
                mr: 2,
                display: {
                  xs: 'none',
                  md: 'block',
                },
              }}
            >
              <TextField
                size="small"
                fullWidth
                placeholder="Search candidates…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                slotProps={{
                  htmlInput: {
                    'aria-label': 'Search workspace candidates',
                    maxLength: 120,
                  },
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <IconButton type="submit" size="small" aria-label="Search workspace" edge="start">
                          <SearchRounded sx={{ fontSize: 18 }} />
                        </IconButton>
                      </InputAdornment>
                    ),
                  },
                }}
              />
            </Box>
          )}
          {user.role === 'admin' && location.pathname === '/dashboard' && (
            <Tooltip title="Switch dashboard workspace">
              <ToggleButtonGroup
                exclusive
                size="small"
                value={dashboardMode}
                onChange={(_event, value) => {
                  if (value) navigate(`/dashboard?view=${value}`);
                }}
                aria-label="Dashboard workspace"
                sx={{
                  mr: { xs: 0.5, sm: 1.25 },
                  flexShrink: 0,
                  '& .MuiToggleButton-root': {
                    px: { xs: 0.8, sm: 1.25 },
                    py: 0.7,
                    minWidth: { xs: 34, sm: 'auto' },
                    borderColor: 'divider',
                    color: 'text.secondary',
                    fontSize: 11,
                    fontWeight: 750,
                    textTransform: 'none',
                    '&.Mui-selected': {
                      color: '#fff',
                      bgcolor: 'primary.main',
                      borderColor: 'primary.main',
                      '&:hover': { bgcolor: 'primary.dark' },
                    },
                  },
                }}
              >
                <ToggleButton value="naukri" aria-label="Naukri dashboard"><Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>Naukri</Box><Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>N</Box></ToggleButton>
                <ToggleButton value="recovery" aria-label="BD Recovery dashboard"><Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>BD Recovery</Box><Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>BD</Box></ToggleButton>
              </ToggleButtonGroup>
            </Tooltip>
          )}
          <Tooltip title={refreshing ? 'Refreshing application…' : 'Refresh application'}>
            <span>
              <IconButton
                aria-label="Refresh application"
                aria-busy={refreshing}
                disabled={refreshing}
                onClick={async () => {
                  if (refreshing) return;
                  setRefreshing(true);
                  try {
                    await refreshApplication();
                  } finally {
                    setRefreshing(false);
                  }
                }}
                sx={{
                  mr: 1,
                  color: 'text.secondary',
                  '&:hover': { color: 'primary.main', bgcolor: 'action.selected' },
                }}
              >
                <RefreshRounded />
              </IconButton>
            </span>
          </Tooltip>
          {user.role === 'staff' && (
            <Tooltip title="Assignment notifications">
              <IconButton aria-label={`Assignment notifications, ${unreadNotifications} unread`} onClick={(event) => setNotificationAnchor(event.currentTarget)} sx={{ mr: 1, color: 'text.secondary' }}>
                <Badge badgeContent={unreadNotifications} color="error"><NotificationsNoneRounded /></Badge>
              </IconButton>
            </Tooltip>
          )}
          {user.role !== 'student' && user.role !== 'staff' && (
            <Tooltip title="Activity inbox">
              <IconButton
                aria-label="Open workspace activity inbox"
                onClick={() => navigate('/dashboard?inbox=1')}
                sx={{
                  mr: 1,
                  color: 'text.secondary',
                  display: user.role === 'admin' && location.pathname === '/dashboard' ? { xs: 'none', md: 'inline-flex' } : 'inline-flex',
                }}
              >
                <NotificationsNoneRounded />
              </IconButton>
            </Tooltip>
          )}
          <Tooltip title={`Use ${mode === 'light' ? 'dark' : 'light'} theme`}>
            <IconButton
              aria-label={`Use ${mode === 'light' ? 'dark' : 'light'} theme`}
              onClick={toggleMode}
              sx={{
                width: 40,
                height: 40,
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: 'action.hover',
                color: 'text.secondary',
                '&:hover': {
                  bgcolor: 'action.selected',
                  color: 'primary.main',
                },
              }}
            >
              {mode === 'light' ? (
                <DarkModeOutlined
                  sx={{
                    fontSize: 21,
                  }}
                />
              ) : (
                <LightModeOutlined
                  sx={{
                    fontSize: 21,
                  }}
                />
              )}
            </IconButton>
          </Tooltip>
          <Tooltip title={accountName}>
            <IconButton
              aria-label={`Open account menu for ${accountName}`}
              aria-haspopup="menu"
              aria-expanded={Boolean(anchor)}
              onClick={(event) => setAnchor(event.currentTarget)}
              sx={{
                ml: 1,
                p: 0.5,
                border: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Box
                component="span"
                sx={{
                  width: 34,
                  height: 34,
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                  bgcolor: mode === 'light' ? '#642dff' : '#a78bfa',
                  color: mode === 'light' ? '#ffffff' : '#171331',
                  fontSize: 16,
                  fontWeight: 750,
                  lineHeight: 1,
                  fontFamily: 'Arial, sans-serif',
                }}
              >
                {accountInitial}
              </Box>
            </IconButton>
          </Tooltip>
          <Box
            sx={{
              ml: 1.5,
              maxWidth: 160,
              display: {
                xs: 'none',
                xl: 'block',
              },
            }}
          >
            <Typography
              variant="body2"
              noWrap
              sx={{
                fontWeight: 700,
              }}
            >
              {accountName}
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                textTransform: 'capitalize',
              }}
            >
              {user.role === 'admin' ? 'Administrator' : user.role}
            </Typography>
          </Box>
          <MuiMenu
            anchorEl={notificationAnchor}
            open={Boolean(notificationAnchor)}
            onClose={() => setNotificationAnchor(null)}
            slotProps={{ paper: { sx: { mt: 1, width: 360, maxWidth: 'calc(100vw - 24px)', maxHeight: 440, borderRadius: 3 } } }}
          >
            <MenuItem disabled sx={{ opacity: '1 !important', fontWeight: 750 }}>Assignment notifications</MenuItem>
            {unreadNotifications > 0 && <MenuItem onClick={async () => {
              await apiClient.patch('/notifications/read-all');
              setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
              setUnreadNotifications(0);
            }}>Mark all as read</MenuItem>}
            {notifications.length === 0 ? <MenuItem disabled>No assignment notifications yet</MenuItem> : notifications.map((item) => (
              <MenuItem key={item._id} onClick={async () => {
                setNotificationAnchor(null);
                if (!item.readAt) {
                  await apiClient.patch(`/notifications/${item._id}/read`);
                  setNotifications((current) => current.map((row) => row._id === item._id ? { ...row, readAt: new Date().toISOString() } : row));
                  setUnreadNotifications((count) => Math.max(0, count - 1));
                }
                const candidate = item.students?.[0]?.candidateName;
                if (candidate) navigate(`/students?view=list&search=${encodeURIComponent(candidate)}`);
              }} sx={{ whiteSpace: 'normal', alignItems: 'flex-start', py: 1.25, bgcolor: item.readAt ? 'transparent' : 'action.hover' }}>
                <Box><Typography variant="body2" sx={{ fontWeight: 750 }}>{item.title}</Typography><Typography variant="caption" color="text.secondary">{item.message}</Typography><Typography variant="caption" display="block" color="text.disabled">{new Date(item.createdAt).toLocaleString()}</Typography></Box>
              </MenuItem>
            ))}
          </MuiMenu>
          <MuiMenu
            anchorEl={anchor}
            open={Boolean(anchor)}
            onClose={() => setAnchor(null)}
            slotProps={{
              paper: {
                sx: {
                  mt: 1,
                  minWidth: 180,
                  maxWidth: 'calc(100vw - 32px)',
                  '& .MuiMenuItem-root': {
                    whiteSpace: 'normal',
                    overflowWrap: 'anywhere',
                  },
                  borderRadius: 3,
                  backdropFilter: 'blur(20px)',
                  border: '1px solid',
                  borderColor: 'divider',
                },
              },
            }}
          >
            <MenuItem
              disabled
              sx={{
                opacity: '1 !important',
                fontWeight: 750,
              }}
            >
              {user.name}
            </MenuItem>
            <Divider
              sx={{
                my: 0.5,
              }}
            />
            <MenuItem
              onClick={() => {
                setAnchor(null);
                navigate('/settings');
              }}
            >
              <Settings
                sx={{
                  mr: 1.5,
                  fontSize: 18,
                }}
              />{' '}
              Security
            </MenuItem>
            <MenuItem
              onClick={handleLogout}
              sx={{
                color: 'error.main',
              }}
            >
              <Logout
                sx={{
                  mr: 1.5,
                  fontSize: 18,
                }}
              />{' '}
              Logout
            </MenuItem>
          </MuiMenu>
        </Toolbar>
      </AppBar>
      <Box
        component="nav"
        aria-label="Primary navigation"
        sx={{
          width: {
            lg: sidebarWidth,
          },
          flexShrink: {
            lg: 0,
          },
        }}
      >
        <Drawer
          variant={mobile ? 'temporary' : 'permanent'}
          open={mobile ? drawerOpen : true}
          onClose={() => setDrawerOpen(false)}
          ModalProps={{
            keepMounted: true,
          }}
          sx={{
            '& .MuiDrawer-paper': {
              width: {
                xs: drawerWidth,
                lg: sidebarWidth,
              },
              maxWidth: 'calc(100vw - 24px)',
              top: {
                lg: 16,
              },
              left: {
                lg: 16,
              },
              height: {
                lg: 'calc(100% - 32px)',
              },
              borderRadius: {
                lg: '20px',
              },
              borderRight: '1px solid',
              borderColor: 'divider',
              bgcolor: (theme) =>
                theme.palette.mode === 'light' ? 'rgba(250,248,255,.72)' : 'rgba(11,14,38,.84)',
              backdropFilter: 'blur(24px) saturate(190%)',
              WebkitBackdropFilter: 'blur(24px) saturate(190%)',
              backgroundImage: 'none',
              overflowX: 'hidden',
              transition: (theme) =>
                theme.transitions.create(['width', 'box-shadow'], {
                  duration: theme.transitions.duration.standard,
                  easing: theme.transitions.easing.easeInOut,
                }),
            },
            '& .sidebar-copy, & .sidebar-card': {
              display: compactSidebar ? 'none' : undefined,
              opacity: 1,
              transform: 'none',
              pointerEvents: 'auto',
              transition: (theme) =>
                theme.transitions.create(['opacity', 'transform'], {
                  duration: theme.transitions.duration.shorter,
                  easing: theme.transitions.easing.easeOut,
                }),
            },
          }}
        >
          {drawer}
        </Drawer>
      </Box>
      <Box
        component="main"
        sx={{
          flex: 1,
          minWidth: 0,
          bgcolor: 'background.default',
          ...(dashboard && {
            background:
              mode === 'light'
                ? 'linear-gradient(135deg, rgba(249,248,255,.88), rgba(241,237,255,.78) 65%, rgba(248,247,255,.9))'
                : 'linear-gradient(135deg, #090c22, #111033 65%, #0b0d27)',
            minHeight: '100dvh',
          }),
        }}
      >
        <Toolbar
          sx={{
            minHeight: {
              xs: 64,
              lg: 72,
            },
          }}
        />
        <Box
          sx={{
            p: {
              xs: 1.5,
              sm: 3,
              lg: 4,
            },
            pt: {
              xs: 3.5,
              lg: 4,
            },
            pl: {
              lg: 4.5,
            },
            pr: {
              xs: 1.5,
              sm: 3,
              lg: 2.5,
            },
            maxWidth: 1920,
            mx: 'auto',
          }}
        >
          <Outlet context={{ sidebarCollapsed: collapsed, mobile }} />
        </Box>
      </Box>
    </Box>
  );
}
