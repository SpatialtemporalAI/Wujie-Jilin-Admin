const local: App.I18n.Schema = {
  system: {
    title: 'Jilin-Admin System',
    updateTitle: 'System Version Update Notification',
    updateContent: 'A new version of the system has been detected. Do you want to refresh the page immediately?',
    updateConfirm: 'Refresh immediately',
    updateCancel: 'Later'
  },
  common: {
    selectAtLeastOne: 'Please select at least one item',
    pleaseSelect: 'Please select data to operate first',
    action: 'Action',
    add: 'Add',
    addSuccess: 'Add Success',
    backToHome: 'Back to home',
    back: 'Back',
    batchDelete: 'Batch Delete',
    cancel: 'Cancel',
    close: 'Close',
    check: 'Check',
    selectAll: 'Select All',
    expandColumn: 'Expand Column',
    columnSetting: 'Column Setting',
    config: 'Config',
    confirm: 'Confirm',
    delete: 'Delete',
    deleteSuccess: 'Delete Success',
    deleteFailed: 'Delete Failed',
    confirmDelete: 'Are you sure you want to delete?',
    loadDataFailed: 'Failed to load data',
    edit: 'Edit',
    warning: 'Warning',
    error: 'Error',
    index: 'Index',
    keywordSearch: 'Please enter keyword',
    logout: 'Logout',
    logoutConfirm: 'Are you sure you want to log out?',
    lookForward: 'Coming soon',
    modify: 'Modify',
    modifySuccess: 'Modify Success',
    saveSuccess: 'Save Success',
    status: 'Status',
    noData: 'No Data',
    operate: 'Operate',
    pleaseCheckValue: 'Please check whether the value is valid',
    pleaseEnter: 'Please enter',
    refresh: 'Refresh',
    reset: 'Reset',
    search: 'Search',
    switch: 'Switch',
    tip: 'Tip',
    title: 'Title',
    trigger: 'Trigger',
    update: 'Update',
    updateSuccess: 'Update Success',
    updateFailed: 'Update Failed',
    userCenter: 'User Center',
    changePassword: 'Change Password',
    yesOrNo: {
      yes: 'Yes',
      no: 'No'
    },
    export: 'Export',
    exporting: 'Exporting',
    exportTaskSubmitted: 'Export task submitted, download it from the top bar',
    exportFailed: 'Export failed, please try again later'
  },
  request: {
    logout: 'Logout user after request failed',
    logoutMsg: 'User status is invalid, please log in again',
    logoutWithModal: 'Pop up modal after request failed and then log out user',
    logoutWithModalMsg: 'User status is invalid, please log in again',
    refreshToken: 'The requested token has expired, refresh the token',
    tokenExpired: 'The requested token has expired',
    error: 'Request Exception'
  },
  theme: {
    themeDrawerTitle: 'Theme Configuration',
    tabs: {
      appearance: 'Appearance',
      layout: 'Layout',
      general: 'General',
      preset: 'Preset'
    },
    appearance: {
      themeSchema: {
        title: 'Theme Schema',
        light: 'Light',
        dark: 'Dark',
        auto: 'Follow System'
      },
      grayscale: 'Grayscale',
      colourWeakness: 'Colour Weakness',
      themeColor: {
        title: 'Theme Color',
        primary: 'Primary',
        info: 'Info',
        success: 'Success',
        warning: 'Warning',
        error: 'Error',
        followPrimary: 'Follow Primary'
      },
      themeRadius: {
        title: 'Theme Radius'
      },
      recommendColor: 'Apply Recommended Color Algorithm',
      recommendColorDesc: 'The recommended color algorithm refers to',
      preset: {
        title: 'Theme Presets',
        apply: 'Apply',
        applySuccess: 'Preset applied successfully',
        default: {
          name: 'Default Preset',
          desc: 'Default theme preset with balanced settings'
        },
        dark: {
          name: 'Dark Preset',
          desc: 'Dark theme preset for night time usage'
        },
        compact: {
          name: 'Compact Preset',
          desc: 'Compact layout preset for small screens'
        },
        azir: {
          name: "Azir's Preset",
          desc: 'It is a cold and elegant preset that Azir likes'
        }
      }
    },
    layout: {
      layoutMode: {
        title: 'Layout Mode',
        vertical: 'Vertical Mode',
        horizontal: 'Horizontal Mode',
        'vertical-mix': 'Vertical Mix Mode',
        'vertical-hybrid-header-first': 'Left Hybrid Header-First',
        'top-hybrid-sidebar-first': 'Top-Hybrid Sidebar-First',
        'top-hybrid-header-first': 'Top-Hybrid Header-First',
        vertical_detail: 'Vertical menu layout, with the menu on the left and content on the right.',
        'vertical-mix_detail':
          'Vertical mix-menu layout, with the primary menu on the dark left side and the secondary menu on the lighter left side.',
        'vertical-hybrid-header-first_detail':
          'Left hybrid layout, with the primary menu at the top, the secondary menu on the dark left side, and the tertiary menu on the lighter left side.',
        horizontal_detail: 'Horizontal menu layout, with the menu at the top and content below.',
        'top-hybrid-sidebar-first_detail':
          'Top hybrid layout, with the primary menu on the left and the secondary menu at the top.',
        'top-hybrid-header-first_detail':
          'Top hybrid layout, with the primary menu at the top and the secondary menu on the left.'
      },
      tab: {
        title: 'Tab Settings',
        visible: 'Tab Visible',
        cache: 'Tag Bar Info Cache',
        cacheTip: 'One-click to open/close global keepalive',
        height: 'Tab Height',
        mode: {
          title: 'Tab Mode',
          slider: 'Slider',
          chrome: 'Chrome',
          button: 'Button'
        },
        closeByMiddleClick: 'Close Tab by Middle Click',
        closeByMiddleClickTip: 'Enable closing tabs by clicking with the middle mouse button'
      },
      header: {
        title: 'Header Settings',
        height: 'Header Height',
        breadcrumb: {
          visible: 'Breadcrumb Visible',
          showIcon: 'Breadcrumb Icon Visible'
        }
      },
      sider: {
        title: 'Sider Settings',
        inverted: 'Dark Sider',
        width: 'Sider Width',
        collapsedWidth: 'Sider Collapsed Width',
        mixWidth: 'Mix Sider Width',
        mixCollapsedWidth: 'Mix Sider Collapse Width',
        mixChildMenuWidth: 'Mix Child Menu Width',
        autoSelectFirstMenu: 'Auto Select First Submenu',
        autoSelectFirstMenuTip:
          'When a first-level menu is clicked, the first submenu is automatically selected and navigated to the deepest level'
      },
      footer: {
        title: 'Footer Settings',
        visible: 'Footer Visible',
        fixed: 'Fixed Footer',
        height: 'Footer Height',
        right: 'Right Footer'
      },
      content: {
        title: 'Content Area Settings',
        scrollMode: {
          title: 'Scroll Mode',
          tip: 'The theme scroll only scrolls the main part, the outer scroll can carry the header and footer together',
          wrapper: 'Wrapper',
          content: 'Content'
        },
        page: {
          animate: 'Page Animate',
          mode: {
            title: 'Page Animate Mode',
            fade: 'Fade',
            'fade-slide': 'Slide',
            'fade-bottom': 'Fade Zoom',
            'fade-scale': 'Fade Scale',
            'zoom-fade': 'Zoom Fade',
            'zoom-out': 'Zoom Out',
            none: 'None'
          }
        },
        fixedHeaderAndTab: 'Fixed Header And Tab'
      }
    },
    general: {
      title: 'General Settings',
      watermark: {
        title: 'Watermark Settings',
        visible: 'Watermark Full Screen Visible',
        text: 'Custom Watermark Text',
        enableUserName: 'Enable User Name Watermark',
        enableTime: 'Show Current Time',
        timeFormat: 'Time Format'
      },
      multilingual: {
        title: 'Multilingual Settings',
        visible: 'Display multilingual button'
      },
      globalSearch: {
        title: 'Global Search Settings',
        visible: 'Display GlobalSearch button'
      }
    },
    configOperation: {
      copyConfig: 'Copy Config',
      copySuccessMsg: 'Copy Success, Please replace the variable "themeSettings" in "src/theme/settings.ts"',
      resetConfig: 'Reset Config',
      resetSuccessMsg: 'Reset Success'
    }
  },
  route: {
    login: 'Login',
    403: 'No Permission',
    404: 'Page Not Found',
    500: 'Server Error',
    'iframe-page': 'Iframe',
    home: 'Home',
    manage: 'Manage',
    manage_menu: 'Menu Management',
    manage_role: 'Role Management',
    'open-merchant': 'Open Merchant',
    'open-merchant_merchant': 'Merchant Management',
    'open-merchant_call-log': 'Call Log',
    'open-merchant_call-log_list': 'List',
    'open-merchant_call-log_delete': 'Delete',
    'voice-consultation': 'Voice Consultation',
    'voice-consultation_list': 'List',
    'voice-consultation_detail': 'Detail',
    'voice-consultation_export': 'Export',
    manage_user: 'User Management',
    manage_dict: 'Dict Management',
    manage_config: 'System Config',
    manage_announcement: 'Announcement',
    'manage_ip-blacklist': 'IP Blacklist',
    log: 'Log Management',
    'log_login-log': 'Login Log',
    'log_online-user': 'Online Users',
    'log_operation-log': 'Operation Log',
    'log_robot-log': 'Robot Event Log',
    'export-task': 'Export Tasks',
    monitor: 'Monitor Dashboard',
    demo: 'Example',
    demo_upload: 'Upload Demo',
    demo_dict: 'Dict Component Demo',
    manage_file: 'File Management',
    manage_scheduler: 'Task Management',
    'manage_scheduler-log': 'Execution Log',
    robot: 'Robot',
    robot_model: 'Robot Model',
    robots: 'Robot Management',
    scene: 'Scene',
    settings: 'Parameter Config',
    scene_group: 'Scene Group',
    scene_map: 'Scene Map',
    'map-editor': 'Map Editor',
    task: 'Task Management',
    'operation-monitor': 'Operation Monitor',
    monitor_view: 'View',
    manage_menu_list: 'List',
    manage_menu_add: 'Add',
    manage_menu_edit: 'Edit',
    manage_menu_delete: 'Delete',
    manage_role_list: 'List',
    manage_role_add: 'Add',
    manage_role_edit: 'Edit',
    manage_role_delete: 'Delete',
    manage_user_list: 'List',
    manage_user_add: 'Add',
    manage_user_edit: 'Edit',
    manage_user_delete: 'Delete',
    manage_dict_list: 'List',
    manage_dict_add: 'Add',
    manage_dict_edit: 'Edit',
    manage_dict_delete: 'Delete',
    manage_config_list: 'List',
    manage_config_add: 'Add',
    manage_config_edit: 'Edit',
    manage_config_delete: 'Delete',
    manage_announcement_list: 'List',
    manage_announcement_add: 'Add',
    manage_announcement_edit: 'Edit',
    manage_announcement_delete: 'Delete',
    manage_announcement_publish: 'Publish',
    manage_file_list: 'List',
    manage_file_upload: 'Upload',
    manage_file_download: 'Download',
    manage_file_delete: 'Delete',
    'manage_ip-blacklist_list': 'List',
    'manage_ip-blacklist_add': 'Add',
    'manage_ip-blacklist_remove': 'Remove',
    merchant_list: 'List',
    merchant_add: 'Add',
    merchant_edit: 'Edit',
    merchant_delete: 'Delete',
    'log_login-log_list': 'List',
    'log_login-log_delete': 'Delete',
    'log_operation-log_list': 'List',
    'log_operation-log_delete': 'Delete',
    'log_robot-log_list': 'List',
    'log_robot-log_delete': 'Delete',
    'log_online-user_list': 'List',
    'log_online-user_kick': 'Force Offline',
    manage_scheduler_add: 'Add',
    manage_scheduler_edit: 'Edit',
    manage_scheduler_delete: 'Delete',
    manage_scheduler_detail: 'Detail',
    manage_scheduler_status: 'Enable/Disable',
    manage_scheduler_trigger: 'Run Now',
    'manage_scheduler-log_detail': 'Detail',
    'manage_scheduler-log_delete': 'Delete',
    robot_model_list: 'List',
    robot_model_add: 'Add',
    robot_model_edit: 'Edit',
    robot_model_delete: 'Delete',
    robot_manage_list: 'List',
    robot_manage_add: 'Add',
    robot_manage_edit: 'Edit',
    robot_manage_delete: 'Delete',
    robot_manage_grpc_config: 'gRPC Config',
    robot_manage_restart: 'Restart',
    scene_group_list: 'List',
    scene_group_add: 'Add',
    scene_group_edit: 'Edit',
    scene_group_delete: 'Delete',
    scene_map_list: 'List',
    scene_map_add: 'Add',
    scene_map_edit: 'Edit',
    scene_map_delete: 'Delete',
    scene_map_editor_list: 'List',
    scene_map_editor_add: 'Add',
    scene_map_editor_edit: 'Edit',
    scene_map_editor_delete: 'Delete',
    task_list: 'List',
    task_add: 'Add',
    task_edit: 'Edit',
    task_delete: 'Delete',
    task_execution_start: 'Start',
    task_execution_control: 'Pause/Resume',
    operation_monitor_list: 'List',
    settings_list: 'List',
    settings_edit: 'Edit',
    face: 'Face DB',
    face_db_create: 'Create',
    face_db_list: 'List',
    face_entity_list: 'List',
    face_entity_add: 'Add',
    face_entity_delete: 'Delete',
    face_image_add: 'Upload',
    face_image_delete: 'Delete',
    face_search: 'Search',
    face_detect: 'Detect',
    meeting: 'Meeting',
    meeting_voiceprint: 'Voiceprint',
    meeting_minutes: 'Minutes',
    meeting_bluetooth: 'Bluetooth',
    meeting_voiceprint_list: 'List',
    meeting_voiceprint_add: 'Register',
    meeting_voiceprint_delete: 'Delete',
    meeting_voiceprint_meeting_mode: 'Meeting Mode',
    meeting_minutes_list: 'List',
    meeting_minutes_detail: 'Detail',
    meeting_minutes_edit: 'Edit',
    meeting_minutes_delete: 'Delete',
    meeting_minutes_export: 'Export',
    meeting_bluetooth_list: 'List'
  },
  page: {
    login: {
      common: {
        loginOrRegister: 'Login / Register',
        userNamePlaceholder: 'Please enter user name',
        phonePlaceholder: 'Please enter phone number',
        codePlaceholder: 'Please enter verification code',
        passwordPlaceholder: 'Please enter password',
        confirmPasswordPlaceholder: 'Please enter password again',
        codeLogin: 'Verification code login',
        confirm: 'Confirm',
        back: 'Back',
        validateSuccess: 'Verification passed',
        loginSuccess: 'Login successfully',
        welcomeBack: 'Welcome back, {userName} !'
      },
      pwdLogin: {
        title: 'Password Login',
        rememberMe: 'Remember me',
        forgetPassword: 'Forget password?',
        register: 'Register',
        otherAccountLogin: 'Other Account Login',
        otherLoginMode: 'Other Login Mode',
        superAdmin: 'Super Admin',
        admin: 'Admin',
        user: 'User'
      },
      codeLogin: {
        title: 'Verification Code Login',
        getCode: 'Get verification code',
        reGetCode: 'Reacquire after {time}s',
        sendCodeSuccess: 'Verification code sent successfully',
        imageCodePlaceholder: 'Please enter image verification code'
      },
      register: {
        title: 'Register',
        agreement: 'I have read and agree to',
        protocol: '《User Agreement》',
        policy: '《Privacy Policy》'
      },
      resetPwd: {
        title: 'Reset Password'
      },
      bindWeChat: {
        title: 'Bind WeChat'
      }
    },
    home: {
      branchDesc:
        'For the convenience of everyone in developing and updating the merge, we have streamlined the code of the main branch, only retaining the homepage menu, and the rest of the content has been moved to the example branch for maintenance. The preview address displays the content of the example branch.',
      greeting: 'Good morning, {userName}, today is another day full of vitality!',
      weatherDesc: 'Today is cloudy to clear, 20℃ - 25℃!',
      projectCount: 'Project Count',
      todo: 'Todo',
      message: 'Message',
      downloadCount: 'Download Count',
      registerCount: 'Register Count',
      schedule: 'Work and rest Schedule',
      study: 'Study',
      work: 'Work',
      rest: 'Rest',
      entertainment: 'Entertainment',
      visitCount: 'Visit Count',
      turnover: 'Turnover',
      dealCount: 'Deal Count',
      projectNews: {
        title: 'Project News',
        moreNews: 'More News',
        desc1: 'Wujie-Jilin-Admin created the open source project soybean-admin on May 28, 2021!',
        desc2: 'Yanbowe submitted a bug to soybean-admin, the multi-tab bar will not adapt.',
        desc3: 'Wujie-Jilin-Admin is ready to do sufficient preparation for the release of soybean-admin!',
        desc4: 'Wujie-Jilin-Admin is busy writing project documentation for soybean-admin!',
        desc5: 'Wujie-Jilin-Admin just wrote some of the workbench pages casually, and it was enough to see!'
      },
      creativity: 'Creativity'
    },
    monitor: {
      systemResources: 'System Resources',
      apiStats: 'API Service Quality',
      systemInfo: 'System Info',
      cpuUsage: 'CPU Usage',
      memoryUsage: 'Memory Usage',
      diskUsage: 'Disk Usage',
      avgResponseTime: 'Avg Response Time',
      errorRate: 'Error Rate',
      uptime: 'Uptime',
      processCount: 'Process Count',
      pythonVersion: 'Python Version',
      osName: 'OS',
      cpuCount: 'CPU Cores',
      day: 'd',
      hour: 'h',
      minute: 'm'
    },
    demo: {
      upload: {
        title: 'File Upload Demo',
        singleUpload: 'Single File Upload',
        multiUpload: 'Multi-File Upload',
        selectFile: 'Select File',
        selectFiles: 'Select Multiple Files',
        uploading: 'Uploading...',
        uploadSuccess: 'Upload Success',
        uploadFailed: 'Upload Failed',
        fileSize: 'File Size',
        fileType: 'File Type',
        fileName: 'File Name',
        uploadResult: 'Upload Result',
        dragOrClick: 'Click or drag files to this area to upload',
        startUpload: 'Start Upload'
      },
      dict: {
        selectDemo: 'DictSelect Dropdown',
        selectLabel: 'Basic usage: load dict options via dict-code',
        selectWithDefault: 'With default value: v-model binds initial value',
        tagDemo: 'DictTag Display',
        tagLabel: 'Show label tag based on dict value',
        textDemo: 'DictText Display',
        textLabel: 'Show label text based on dict value',
        tableDemo: 'Dict in Table',
        tableLabel: 'Use DictText and DictTag for custom column rendering in NDataTable'
      }
    },

    manage: {
      common: {
        status: {
          enable: 'Enable',
          disable: 'Disable'
        }
      },
      role: {
        title: 'Role List',
        roleName: 'Role Name',
        roleCode: 'Role Code',
        roleStatus: 'Role Status',
        roleDesc: 'Role Description',
        menuAuth: 'Permission Config',
        buttonAuth: 'Button Auth',
        form: {
          roleName: 'Please enter role name',
          roleCode: 'Please enter role code',
          roleStatus: 'Please select role status',
          roleDesc: 'Please enter role description'
        },
        addRole: 'Add Role',
        editRole: 'Edit Role'
      },
      merchant: {
        title: 'Merchant List',
        merchantName: 'Merchant Name',
        merchantCode: 'Merchant Code',
        merchantStatus: 'Status',
        apiKey: 'API Key',
        apiSecret: 'API Secret',
        contactName: 'Contact',
        contactPhone: 'Phone',
        contactEmail: 'Email',
        remark: 'Remark',
        bindRobot: 'Bind Robots',
        addMerchant: 'Add Merchant',
        editMerchant: 'Edit Merchant',
        resetApiKey: 'Reset API Key',
        resetConfirm: 'Reset will invalidate the old key immediately. Continue?',
        apiKeyTitle: 'API Credentials',
        secretOnceTip: 'The API Secret is shown only once. Copy and save it now. If lost, you can only reset it.',
        showSecret: 'Show',
        hideSecret: 'Hide',
        copy: 'Copy',
        copySuccess: 'Copied',
        copyFailed: 'Copy failed',
        form: {
          merchantName: 'Please enter merchant name',
          merchantCode: 'Please enter merchant code',
          merchantStatus: 'Please select status',
          contactName: 'Please enter contact name',
          contactPhone: 'Please enter phone',
          contactEmail: 'Please enter email',
          bindRobot: 'Please select bound robots',
          remark: 'Please enter remark'
        }
      },
      callLog: {
        merchantName: 'Merchant',
        apiKey: 'API Key',
        action: 'Action',
        method: 'HTTP Method',
        path: 'Path',
        ip: 'IP',
        success: 'Success',
        successTrue: 'Success',
        successFalse: 'Failed',
        responseCode: 'Status Code',
        elapsedMs: 'Elapsed',
        callTime: 'Call Time',
        errorMsg: 'Error',
        viewDetail: 'Detail',
        detailTitle: 'Call Log Detail',
        requestParams: 'Request Params (masked)',
        responseResult: 'Response Result (masked)',
        clear: 'Clear >30d',
        clearConfirm: 'This will clear call logs older than 30 days. Continue?',
        form: {
          action: 'Please enter action',
          apiKey: 'Please enter API Key',
          startTime: 'Start time',
          endTime: 'End time'
        }
      },
      voiceConsultation: {
        title: 'Voice Consultation',
        totalInteractions: 'Total Interactions',
        todayInteractions: "Today's Interactions",
        avgDuration: 'Avg Session Duration',
        vsLastWeek: 'vs last week',
        vsLastSunday: 'vs last Sunday',
        vsYesterday: 'vs yesterday',
        intentDistribution: 'Intent Distribution',
        triggerDistribution: 'Trigger Method',
        records: 'Q&A Records',
        time: 'Time',
        trigger: 'Trigger',
        robot: 'Robot',
        turns: 'Turns',
        questionSummary: 'Question Summary',
        duration: 'Duration',
        status: 'Status',
        viewDetail: 'View',
        detailTitle: 'Session Detail',
        turnList: 'Conversation Turns',
        turnNo: 'Turn',
        question: 'Question',
        answer: 'Answer',
        occurredAt: 'Occurred At',
        createdAt: 'Created At',
        allRobots: 'All Robots',
        allTriggers: 'All Triggers',
        allStatuses: 'All Statuses',
        keywordPlaceholder: 'Search keywords, questions, patients...',
        form: {
          startTime: 'Start time',
          endTime: 'End time'
        },
        triggerMethod: {
          wake_word: 'Wake Word',
          face_recognition: 'Face Recognition'
        },
        statusLabel: {
          in_progress: 'In Progress',
          completed: 'Completed',
          interrupted: 'Interrupted'
        },
        intentType: {
          indoor_navigation: 'Indoor Navigation',
          triage_qa: 'Triage Q&A',
          medical_guide: 'Medical Guide',
          health_check_notice: 'Health Check Notice',
          insurance_guide: 'Insurance Guide',
          admission_notice: 'Admission Notice',
          general_chat: 'General Chat'
        }
      },
      face: {
        title: 'Face DB Management',
        selectDb: 'Face DB',
        selectDbFirst: 'Please select a face DB first',
        createDb: 'Create DB',
        dbNamePlaceholder: 'Please enter face DB name',
        addEntity: 'Add Entity',
        entityIdPlaceholder: 'Please enter entity ID (unique person ID)',
        viewFaces: 'View Faces',
        entityId: 'Entity ID',
        faceCount: 'Face Count',
        labels: 'Labels',
        createdAt: 'Created At',
        facesTitle: 'Face Images',
        facesSub: 'Entity',
        faceId: 'Face ID',
        uploadFace: 'Upload Face',
        uploadImage: 'Upload Image',
        noFaces: 'No face images',
        searchTitle: 'Face Search',
        searchTip: 'Upload a face image to match the most similar entities in the selected DB',
        limit: 'Match Count',
        noMatch: 'No matching entity found',
        confidence: 'Confidence',
        detectTitle: 'Face Detection',
        detectTip: 'Upload an image to detect faces within it',
        maxFaceNum: 'Max Faces',
        faceRect: 'Face Rect',
        probability: 'Probability',
        noFace: 'No face detected'
      },
      user: {
        title: 'User List',
        userName: 'User Name',
        password: 'Password',
        confirmPassword: 'Confirm Password',
        userGender: 'Gender',
        nickName: 'Nick Name',
        userPhone: 'Phone Number',
        userEmail: 'Email',
        userStatus: 'User Status',
        userRole: 'User Role',
        isSuperuser: 'Super Admin',
        changePassword: 'Change Password',
        lastLoginTime: 'Last Login Time',
        lastLoginIp: 'Last Login IP',
        form: {
          userName: 'Please enter user name',
          userGender: 'Please select gender',
          nickName: 'Please enter nick name',
          userPhone: 'Please enter phone number',
          userEmail: 'Please enter email',
          userStatus: 'Please select user status',
          userRole: 'Please select user role',
          isSuperuser: 'Please select whether to be a super admin',
          oldPassword: 'Please enter old password',
          newPassword: 'Please enter new password',
          confirmPassword: 'Please confirm new password',
          passwordMinLength: 'Password length must be at least 6 characters',
          passwordNotMatch: 'The two passwords do not match',
          usernameLength: 'user name length must be between 4 and 20 characters',
          passwordLength: 'password length must be between 6 and 20 characters',
          passwordNoChinese: 'Password cannot contain Chinese characters',
          emailFormat: 'Email format is incorrect',
          phoneFormat: 'Phone number format is incorrect'
        },
        addUser: 'Add User',
        editUser: 'Edit User',
        gender: {
          male: 'Male',
          female: 'Female'
        }
      },
      menu: {
        home: 'Home',
        title: 'Menu List',
        id: 'ID',
        parentId: 'Parent ID',
        parentMenu: 'Parent Menu',
        menuType: 'Menu Type',
        menuName: 'Menu Name',
        routeName: 'Route Name',
        routePath: 'Route Path',
        pathParam: 'Path Param',
        layout: 'Layout Component',
        layoutBase: 'Base Layout',
        layoutBlank: 'Blank Layout',
        page: 'Page Component',
        i18nKey: 'I18n Key',
        icon: 'Icon',
        localIcon: 'Local Icon',
        iconTypeTitle: 'Icon Type',
        order: 'Order',
        constant: 'Constant',
        keepAlive: 'Keep Alive',
        href: 'Href',
        hideInMenu: 'Hide In Menu',
        activeMenu: 'Active Menu',
        multiTab: 'Multi Tab',
        fixedIndexInTab: 'Fixed Index In Tab',
        query: 'Query Params',
        button: 'Button',
        buttonCode: 'Button Code',
        buttonDesc: 'Button Desc',
        permission: 'Permission Code',
        menuStatus: 'Menu Status',
        isSystem: 'System Built-in',
        form: {
          home: 'Please select home',
          parentMenu: 'Please select parent menu',
          menuType: 'Please select menu type',
          menuName: 'Please enter menu name',
          routeName: 'Please enter route name',
          routePath: 'Please enter route path',
          pathParam: 'Please enter path param',
          page: 'Please select page component',
          layout: 'Please select layout component',
          i18nKey: 'Please enter i18n key',
          icon: 'Please enter iconify name',
          localIcon: 'Please enter local icon name',
          order: 'Please enter order',
          keepAlive: 'Please select whether to cache route',
          href: 'Please enter href',
          hideInMenu: 'Please select whether to hide menu',
          activeMenu: 'Please select route name of the highlighted menu',
          multiTab: 'Please select whether to support multiple tabs',
          fixedInTab: 'Please select whether to fix in the tab',
          fixedIndexInTab: 'Please enter the index fixed in the tab',
          queryKey: 'Please enter route parameter Key',
          queryValue: 'Please enter route parameter Value',
          button: 'Please select whether it is a button',
          buttonCode: 'Please enter button code',
          buttonDesc: 'Please enter button description',
          permission: 'Please enter permission code (e.g. sys:menu:add)',
          menuStatus: 'Please select menu status',
          isSystem: 'Please select whether it is a system built-in menu'
        },
        addMenu: 'Add Catalog',
        editMenu: 'Edit Menu',
        addChildMenu: 'Add Child Menu',
        addChildButton: 'Add Button',
        type: {
          directory: 'Directory',
          menu: 'Menu',
          button: 'Button'
        },
        iconType: {
          iconify: 'Iconify Icon',
          local: 'Local Icon'
        }
      },
      dict: {
        title: 'Dict List',
        dictName: 'Dict Name',
        dictCode: 'Dict Code',
        dictDesc: 'Dict Description',
        dictStatus: 'Dict Status',
        isSystem: 'System Built-in',
        sort: 'Sort',
        itemTitle: 'Dict Item List',
        itemValue: 'Item Value',
        itemLabel: 'Item Label',
        itemDesc: 'Item Description',
        itemStatus: 'Item Status',
        form: {
          dictName: 'Please enter dict name',
          dictCode: 'Please enter dict code',
          dictDesc: 'Please enter dict description',
          dictStatus: 'Please select dict status',
          isSystem: 'Please select whether it is a system built-in dict',
          sort: 'Please enter sort number',
          itemValue: 'Please enter item value',
          itemLabel: 'Please enter item label',
          itemDesc: 'Please enter item description',
          extInfo: 'Please enter extension info',
          itemStatus: 'Please select item status'
        },
        addDict: 'Add Dict',
        editDict: 'Edit Dict',
        addDictItem: 'Add Dict Item',
        editDictItem: 'Edit Dict Item',
        dictManage: 'Dict Manage',
        itemManage: 'Item Manage',
        pleaseSelectDict: 'Please select a dict first'
      },
      config: {
        title: 'System Config List',
        configKey: 'Config Key',
        configValue: 'Config Value',
        defaultValue: 'Default Value',
        configDesc: 'Config Description',
        configType: 'Config Type',
        configGroup: 'Config Group',
        editable: 'Editable',
        isSystem: 'System Built-in',
        required: 'Required',
        validationRule: 'Validation Rule',
        form: {
          configKey: 'Please enter config key',
          configValue: 'Please enter config value',
          defaultValue: 'Please enter default value',
          configDesc: 'Please enter config description',
          configType: 'Please select config type',
          configGroup: 'Please select config group',
          editable: 'Please select whether it is editable',
          isSystem: 'Please select whether it is a system built-in config',
          required: 'Please select whether it is required',
          validationRule: 'Please enter validation rule',
          invalidNumber: 'Please enter valid number',
          invalidBoolean: 'Please enter valid boolean value (true/false/1/0/yes/no)',
          invalidJson: 'Please enter valid JSON format',
          invalidArray: 'Please enter valid array format',
          jsonEmpty: 'JSON string cannot be empty',
          jsonBeautifySuccess: 'JSON format beautified successfully',
          jsonFormatError: 'JSON format error, cannot beautify'
        },
        addConfig: 'Add Config',
        editConfig: 'Edit Config',
        resetConfig: 'Reset Config',
        beautifyJson: 'Beautify JSON',
        editInModal: 'Edit in Modal',
        editJson: 'Edit JSON',
        type: {
          string: 'String',
          number: 'Number',
          boolean: 'Boolean',
          json: 'JSON',
          array: 'Array'
        },
        group: {
          system: 'System',
          security: 'Security',
          log: 'Log',
          network: 'Network',
          storage: 'Storage',
          custom: 'Custom'
        }
      },
      ipBlacklist: {
        title: 'IP Blacklist',
        ip: 'IP Address',
        type: 'Type',
        typePermanent: 'Permanent',
        typeTemporary: 'Temporary',
        reason: 'Reason',
        expireAt: 'Expire At',
        expireAtPlaceholder: 'Select expire time',
        expireRequired: 'Temporary blacklist must have an expire time',
        createdAt: 'Created At',
        reasonPlaceholder: 'Enter reason (optional)',
        addTitle: 'Add IP Blacklist',
        form: {
          ip: 'Please enter IP address',
          type: 'Please select blacklist type'
        }
      },
      announcement: {
        title: 'Announcement List',
        noticeType: 'Type',
        targetTypeLabel: 'Target',
        priority: 'Priority',
        senderName: 'Sender',
        publishedAt: 'Published At',
        publish: 'Publish',
        publishSuccess: 'Published successfully',
        status: {
          published: 'Published',
          draft: 'Draft'
        },
        type: {
          announcement: 'Announcement',
          system: 'System',
          operation: 'Operation',
          approval: 'Approval'
        },
        targetType: {
          all: 'All',
          role: 'Role',
          user: 'User'
        },
        form: {
          title: 'Please enter title',
          type: 'Please select notice type',
          targetType: 'Please select target type',
          status: 'Please select status',
          priority: 'Please select priority'
        }
      },
      file: {
        title: 'File List',
        fileName: 'File Name',
        fileSize: 'File Size',
        fileType: 'File Type',
        fileExtension: 'Extension',
        storagePlatform: 'Storage',
        uploadTime: 'Upload Time',
        upload: 'Upload Files',
        download: 'Download',
        preview: 'Preview',
        platform: {
          local: 'Local Storage',
          oss: 'Aliyun OSS'
        },
        form: {
          fileName: 'Enter file name',
          fileExtension: 'Enter extension',
          storagePlatform: 'Select storage platform'
        }
      }
    },
    log: {
      loginLog: {
        title: 'Login Log List',
        username: 'Username',
        ip: 'Login IP',
        status: 'Status',
        detail: 'Detail',
        userAgent: 'Device',
        loginTime: 'Login Time',
        success: 'Success',
        failed: 'Failed',
        clear: 'Clear Logs',
        clearConfirm: 'Confirm to clear login logs older than 30 days?',
        form: {
          username: 'Enter username',
          ip: 'Enter IP address',
          status: 'Select status',
          timeRange: 'Time Range',
          startTime: 'Start time',
          endTime: 'End time'
        }
      },
      operationLog: {
        title: 'Operation Log List',
        username: 'Operator',
        module: 'Module',
        action: 'Action',
        description: 'Description',
        method: 'Method',
        path: 'Path',
        ip: 'IP',
        responseCode: 'Status Code',
        responseResult: 'Response Result',
        elapsedMs: 'Elapsed(ms)',
        requestParams: 'Request Params',
        operateTime: 'Operate Time',
        viewDetail: 'Detail',
        detailTitle: 'Operation Log Detail',
        clear: 'Clear Logs',
        clearConfirm: 'Confirm to clear operation logs older than 30 days?',
        form: {
          username: 'Enter operator',
          module: 'Enter module',
          action: 'Enter action',
          timeRange: 'Time Range',
          startTime: 'Start time',
          endTime: 'End time'
        }
      },
      onlineUser: {
        title: 'Online Users',
        username: 'Username',
        nickname: 'Nickname',
        ip: 'Login IP',
        userAgent: 'Device',
        loginTime: 'Login Time',
        kick: 'Kick',
        kickAll: 'Kick All',
        kickConfirm: 'Confirm to kick this user offline?',
        kickAllConfirm: 'Confirm to kick all online users offline?',
        kickSuccess: 'User kicked offline',
        kickAllSuccess: 'All sessions kicked offline',
        form: {
          username: 'Enter username',
          ip: 'Enter IP address'
        }
      },
      robotEventLog: {
        title: 'Robot Event Log',
        robotName: 'Robot Name',
        eventStatus: 'Event Status',
        eventContent: 'Event Content',
        statusCritical: 'Critical',
        statusWarning: 'Warning',
        statusInfo: 'Info',
        clear: 'Clear Logs',
        clearConfirm: 'Confirm to clear robot event logs older than 30 days?',
        form: {
          robotName: 'Select robot',
          eventStatus: 'Select event status',
          timeRange: 'Time Range'
        }
      },
      exportTask: {
        title: 'Export Task List',
        taskName: 'Task Name',
        module: 'Module',
        status: 'Status',
        totalRows: 'Rows',
        fileSize: 'File Size',
        createdAt: 'Created At',
        finishedAt: 'Finished At',
        downloadFailed: 'Download failed',
        form: {
          status: 'Filter by status'
        }
      }
    },
    sceneMapEditor: {
      unsavedChangesTitle: 'Unsaved Changes',
      unsavedChangesTip: 'The current scene has unsaved changes. Do you want to save before switching?',
      saveAndSwitch: 'Save and Switch',
      discardAndSwitch: 'Discard and Switch',
      loadMapFailed: 'Failed to load map',
      deleteUnsavedTip: 'The current scene has unsaved changes. They will be lost after deletion. Continue?',
      continueDelete: 'Continue Delete'
    }
  },
  form: {
    required: 'Cannot be empty',
    userName: {
      required: 'Please enter user name',
      invalid: 'User name format is incorrect'
    },
    phone: {
      required: 'Please enter phone number',
      invalid: 'Phone number format is incorrect'
    },
    pwd: {
      required: 'Please enter password',
      invalid: '6-18 characters, including letters, numbers, and underscores'
    },
    confirmPwd: {
      required: 'Please enter password again',
      invalid: 'The two passwords are inconsistent'
    },
    code: {
      required: 'Please enter verification code',
      invalid: 'Verification code format is incorrect'
    },
    email: {
      required: 'Please enter email',
      invalid: 'Email format is incorrect'
    }
  },
  dropdown: {
    closeCurrent: 'Close Current',
    closeOther: 'Close Other',
    closeLeft: 'Close Left',
    closeRight: 'Close Right',
    closeAll: 'Close All',
    pin: 'Pin Tab',
    unpin: 'Unpin Tab'
  },
  icon: {
    themeConfig: 'Theme Configuration',
    themeSchema: 'Theme Schema',
    lang: 'Switch Language',
    fullscreen: 'Fullscreen',
    fullscreenExit: 'Exit Fullscreen',
    reload: 'Reload Page',
    collapse: 'Collapse Menu',
    expand: 'Expand Menu',
    pin: 'Pin',
    unpin: 'Unpin'
  },
  datatable: {
    itemCount: 'Total {total} items',
    fixed: {
      left: 'Left Fixed',
      right: 'Right Fixed',
      unFixed: 'Unfixed'
    }
  },
  notification: {
    title: 'Notification Center',
    markAllAsRead: 'Mark all as read',
    noNotifications: 'No notifications',
    markAllReadSuccess: 'Marked all as read',
    priority: {
      low: 'Low',
      normal: 'Normal',
      high: 'High',
      urgent: 'Urgent'
    }
  },
  exportCenter: {
    title: 'Export Records',
    download: 'Download',
    noRecords: 'No export records',
    refresh: 'Refresh',
    rows: 'rows',
    statusPending: 'Pending',
    statusProcessing: 'Processing',
    statusCompleted: 'Ready',
    statusFailed: 'Failed',
    statusExpired: 'Expired',
    viewAll: 'View All'
  }
};

export default local;
