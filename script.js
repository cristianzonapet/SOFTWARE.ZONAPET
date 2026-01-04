// Variable global para almacenar el paciente actualmente visualizado/editado
let currentPatientId = null;
const SUPPORT_EMAIL = "pet.zonapet@gmail.com"; // Correo de soporte

// --- UTILITIES DE SEGURIDAD Y PERSISTENCIA ---

// Función de hash más robusta
function hashPassword(password) {
    // Usar una función hash más simple pero efectiva
    if (typeof sha256 !== 'undefined') {
        return sha256(password + 'ZONA_PET_SALT');
    } else {
        // Fallback si sha256 no está disponible
        let hash = 0;
        if (password.length === 0) return hash;
        for (let i = 0; i < password.length; i++) {
            const char = password.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convertir a 32bit integer
        }
        return 'fallback_' + Math.abs(hash).toString(36) + '_ZONA_PET';
    }
}

function generateSessionToken(username) {
    return 'ZONAPET-SESSION-' + username + '-' + Date.now();
}

// Inicialización de datos con usuario por defecto mejorado
let users = JSON.parse(localStorage.getItem('zonapet_users')) || [];

// Verificar si existe el usuario por defecto, si no, crearlo
if (users.length === 0) {
    users = [
        { 
            username: "veterinario", 
            email: "vet@zonapet.com", 
            passwordHash: hashPassword("123456") 
        }
    ];
    localStorage.setItem('zonapet_users', JSON.stringify(users));
    console.log('✅ Usuario por defecto creado: veterinario / 123456');
}

let patients = JSON.parse(localStorage.getItem('zonapet_patients')) || [];
let medications = JSON.parse(localStorage.getItem('zonapet_medications')) || [];
let products = JSON.parse(localStorage.getItem('zonapet_products')) || []; 
let appointments = JSON.parse(localStorage.getItem('zonapet_appointments')) || [];
let hospitalized = JSON.parse(localStorage.getItem('zonapet_hospitalized')) || [];
let lastPatientId = parseInt(localStorage.getItem('zonapet_lastPatientId')) || 0; 
let lastBillNumber = parseInt(localStorage.getItem('zonapet_lastBillNumber')) || 0;

function saveUsers() {
    localStorage.setItem('zonapet_users', JSON.stringify(users));
}

function savePatients() {
    localStorage.setItem('zonapet_patients', JSON.stringify(patients));
}

function saveMedications() {
    localStorage.setItem('zonapet_medications', JSON.stringify(medications));
}

function saveProducts() { 
    localStorage.setItem('zonapet_products', JSON.stringify(products));
}

function saveAppointments() {
    localStorage.setItem('zonapet_appointments', JSON.stringify(appointments));
}

function saveHospitalized() {
    localStorage.setItem('zonapet_hospitalized', JSON.stringify(hospitalized));
}

function getNextPatientId() {
    lastPatientId++;
    localStorage.setItem('zonapet_lastPatientId', lastPatientId);
    return lastPatientId;
}

function formatCurrency(amount) {
    return `COP $ ${new Intl.NumberFormat('es-CO').format(amount)}`;
}

// --- GESTIÓN DE AUTENTICACIÓN, REGISTRO Y RECUPERACIÓN (CORREGIDO) ---

function showRegisterForm() {
    document.getElementById('login-form').classList.add('hidden');
    document.getElementById('recovery-form').classList.add('hidden');
    document.getElementById('register-form').classList.remove('hidden');
    clearErrorMessages();
}

function showRecoveryForm() {
    document.getElementById('login-form').classList.add('hidden');
    document.getElementById('register-form').classList.add('hidden');
    document.getElementById('recovery-form').classList.remove('hidden');
    clearErrorMessages();
}

function hideRegisterForm() {
    document.getElementById('register-form').classList.add('hidden');
    document.getElementById('login-form').classList.remove('hidden');
    document.getElementById('register-form').reset();
    clearErrorMessages();
}

function hideRecoveryForm() {
    document.getElementById('recovery-form').classList.add('hidden');
    document.getElementById('login-form').classList.remove('hidden');
    document.getElementById('recovery-form').reset();
    clearErrorMessages();
}

function clearErrorMessages() {
    const errorElements = ['login-error', 'register-error', 'recovery-message'];
    errorElements.forEach(id => {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = '';
            element.style.color = '';
        }
    });
}

// Función de login mejorada
function handleLogin(event) {
    event.preventDefault();
    
    const loginInput = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    const errorElement = document.getElementById('login-error');
    
    console.log('🔐 Intentando login con:', loginInput);
    
    // Validaciones básicas
    if (!loginInput || !password) {
        errorElement.textContent = "Por favor complete todos los campos.";
        return;
    }

    const enteredPasswordHash = hashPassword(password);
    
    console.log('Hash generado:', enteredPasswordHash);
    console.log('Usuarios disponibles:', users.map(u => ({ username: u.username, email: u.email })));
    
    // Buscar usuario por username O email
    const foundUser = users.find(u => {
        const matchUsername = u.username.toLowerCase() === loginInput.toLowerCase();
        const matchEmail = u.email.toLowerCase() === loginInput.toLowerCase();
        const matchPassword = u.passwordHash === enteredPasswordHash;
        return (matchUsername || matchEmail) && matchPassword;
    });

    if (foundUser) {
        console.log('✅ Usuario autenticado exitosamente:', foundUser.username);
        
        // Generar token de sesión
        const token = generateSessionToken(foundUser.username);
        
        // Guardar sesión
        localStorage.setItem('zonapet_sessionToken', token);
        localStorage.setItem('zonapet_currentUser', foundUser.username);
        
        // Cambiar a la aplicación principal
        document.getElementById('auth-screen').classList.add('hidden');
        document.getElementById('main-app').classList.remove('hidden');
        
        // Inicializar la aplicación
        initializeApp();
        
        // Limpiar errores
        errorElement.textContent = '';
        document.getElementById('login-form').reset();
        
    } else {
        console.log('❌ Login fallido para:', loginInput);
        errorElement.textContent = "Usuario, correo electrónico o contraseña incorrectos.";
    }
}

// Función de registro mejorada
function handleRegister(event) {
    event.preventDefault();
    
    const email = document.getElementById('reg-email').value.trim().toLowerCase();
    const username = document.getElementById('reg-username').value.trim();
    const password = document.getElementById('reg-password').value;
    const confirmPassword = document.getElementById('reg-confirm-password').value;
    const errorElement = document.getElementById('register-error');

    console.log('📝 Intentando registro:', { email, username });

    // Limpiar errores previos
    errorElement.textContent = '';

    // Validaciones
    if (!email || !username || !password || !confirmPassword) {
        errorElement.textContent = "Todos los campos son obligatorios.";
        return;
    }

    if (password.length < 3) {
        errorElement.textContent = "La contraseña debe tener al menos 3 caracteres.";
        return;
    }
    
    if (password !== confirmPassword) {
        errorElement.textContent = "Las contraseñas no coinciden.";
        return;
    }
    
    // Verificar si ya existe el usuario o email
    if (users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
        errorElement.textContent = "El nombre de usuario ya está registrado. Por favor, elija otro.";
        return;
    }
    
    if (users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
        errorElement.textContent = "El correo electrónico ya está registrado.";
        return;
    }
    
    // Crear nuevo usuario
    const passwordHash = hashPassword(password);
    const newUser = { 
        username: username, 
        email: email, 
        passwordHash: passwordHash 
    };
    
    users.push(newUser);
    saveUsers();
    
    console.log('✅ Usuario registrado exitosamente:', newUser.username);
    
    // Mostrar mensaje de éxito y regresar al login
    alert(`¡Registro Exitoso! Usuario "${username}" creado. Ya puede iniciar sesión.`);
    hideRegisterForm();
}

// Función de recuperación mejorada
function handleRecovery(event) {
    event.preventDefault();
    
    const recoveryEmail = document.getElementById('recovery-email').value.trim().toLowerCase();
    const messageElement = document.getElementById('recovery-message');

    console.log('🔄 Solicitud de recuperación para:', recoveryEmail);

    // Limpiar mensajes previos
    messageElement.textContent = '';
    messageElement.style.color = '';

    if (!recoveryEmail) {
        messageElement.textContent = "Por favor ingrese su correo electrónico.";
        messageElement.style.color = '#dc3545';
        return;
    }

    const foundUser = users.find(u => u.email.toLowerCase() === recoveryEmail.toLowerCase());

    if (foundUser) {
        const simulatedMessage = `✅ Se ha enviado un correo de recuperación (simulado) a ${recoveryEmail}. Revisa tu bandeja de entrada. Para soporte contacta: ${SUPPORT_EMAIL}`;
        
        messageElement.textContent = simulatedMessage;
        messageElement.style.color = '#28a745';
        
        console.log('✅ Solicitud de recuperación procesada para:', foundUser.username);
    } else {
        messageElement.textContent = "Error: No se encontró ninguna cuenta asociada a ese correo electrónico.";
        messageElement.style.color = '#dc3545';
        
        console.log('❌ Email no encontrado:', recoveryEmail);
    }
}

// Función de logout
function handleLogout() {
    console.log('🚪 Cerrando sesión...');
    
    // Limpiar datos de sesión
    localStorage.removeItem('zonapet_sessionToken');
    localStorage.removeItem('zonapet_currentUser');
    
    // Cambiar a pantalla de login
    document.getElementById('main-app').classList.add('hidden');
    document.getElementById('auth-screen').classList.remove('hidden');
    
    // Resetear formularios
    document.getElementById('login-form').reset();
    clearErrorMessages();
    
    console.log('✅ Sesión cerrada exitosamente');
}

// Función para inicializar la aplicación después del login
function initializeApp() {
    console.log('🚀 Inicializando aplicación...');
    
    // Inicializar todas las listas
    renderGeneralPatientList(); 
    renderInventoryList();
    renderAppointmentList();
    renderHospitalizedList();
    
    // Mostrar sección de listado por defecto
    showSection('listado');
    
    console.log('✅ Aplicación inicializada');
}

// --- GESTIÓN DE NAVEGACIÓN ---

function showSection(sectionId) {
    document.querySelectorAll('.app-section').forEach(section => {
        section.classList.add('hidden');
    });
    document.getElementById(sectionId).classList.remove('hidden');
    
    document.querySelectorAll('nav button').forEach(btn => btn.classList.remove('active'));
    const activeBtn = document.querySelector(`nav button[onclick="showSection('${sectionId}')"]`);
    if (activeBtn) {
        activeBtn.classList.add('active');
    }

    // Inicialización de módulos
    if (sectionId === 'listado') {
        renderGeneralPatientList();
    } else if (sectionId === 'consulta') {
        renderPatientList();
        document.getElementById('new-patient-form').classList.add('hidden');
    } else if (sectionId === 'inventario') { 
        renderInventoryList();
        populateMedicationSelect('med-select'); 
        document.getElementById('new-inventory-form').classList.add('hidden');
    } else if (sectionId === 'calendario') {
        renderAppointmentList();
        document.getElementById('new-appointment-form').classList.add('hidden');
    } else if (sectionId === 'hospitalizacion') {
        renderHospitalizedList();
        document.getElementById('admission-form').classList.add('hidden');
        document.getElementById('hosp-record-view').classList.add('hidden');
    } else if (sectionId === 'recetas') {
        document.getElementById('recipe-form').elements['date'].valueAsDate = new Date();
        document.getElementById('recipe-form').elements['veterinarian'].value = localStorage.getItem('zonapet_currentUser') || '';
        populateMedicationSelect('med-select'); 
        document.getElementById('recipe-generator').classList.add('hidden');
    } else if (sectionId === 'facturacion') {
        document.getElementById('bill-date').valueAsDate = new Date();
        lastBillNumber = parseInt(localStorage.getItem('zonapet_lastBillNumber')) || 0;
        document.getElementById('bill-number').value = `FACT-${String(lastBillNumber + 1).padStart(4, '0')}`;
        document.getElementById('billing-view').classList.add('hidden');
        clearBilling();
    }
}

// --- GESTIÓN DE PACIENTES (CREACIÓN / LISTADO) ---

function showNewPatientForm() {
    document.getElementById('new-patient-form').classList.remove('hidden');
    document.getElementById('patient-form').reset();
    document.getElementById('patient-form').dataset.mode = 'create';
    document.getElementById('patient-form').dataset.patientId = '';
}

// Event listener para el formulario de pacientes
function setupPatientFormListener() {
    const patientForm = document.getElementById('patient-form');
    if (patientForm) {
        patientForm.addEventListener('submit', function(event) {
            event.preventDefault();
            const formData = new FormData(event.target);
            const patientData = Object.fromEntries(formData.entries());
            const formMode = event.target.dataset.mode;
            const patientId = event.target.dataset.patientId;

            // Obtener el sexo del radio button
            const sexo = formData.get('sexo');
            patientData.sexo = sexo;

            if (formMode === 'create') {
                const newPatient = {
                    id: getNextPatientId(), 
                    ...patientData,
                    hc: {
                        anamnesia: "",
                        estadoConciencia: "",
                        frecuenciaRespiratoria: "",
                        frecuenciaCardiaca: "",
                        temperatura: "",
                        pulso: "",
                        condicionCorporal: "",
                        membranasMucosas: "",
                        tiempoLlenadoCapilar: "",
                        temperamento: "",
                        examenFisico: "",
                        diagnosticosDiferenciales: "",
                        metodosDiagnosticos: "",
                        diagnosticoDefinitivo: "",
                        planTerapeutico: "",
                        pronostico: "",
                        observaciones: "",
                        veterinario: localStorage.getItem('zonapet_currentUser') || "",
                        registro: ""
                    },
                    hospitalizationRecords: [] 
                };
                patients.push(newPatient);
                alert(`Paciente ${newPatient.nombre} (ID: ${newPatient.id}) creado con éxito.`);
            } else if (formMode === 'edit') {
                const index = patients.findIndex(p => p.id == patientId);
                if (index !== -1) {
                    // Asegurar que el HC no se sobrescriba al editar la info base
                    const existingHC = patients[index].hc; 
                    patients[index] = { ...patients[index], ...patientData, hc: existingHC };
                    alert('Paciente editado con éxito.');
                }
            }

            savePatients();
            event.target.reset();
            document.getElementById('new-patient-form').classList.add('hidden');
            renderPatientList();
            renderGeneralPatientList();
        });
    }
}

// Función añadida para el botón "Editar" en las listas
function editPatient(patientId) {
    const patient = patients.find(p => p.id == patientId);
    if (!patient) return;
    
    showSection('consulta');
    document.getElementById('new-patient-form').classList.remove('hidden');
    const form = document.getElementById('patient-form');
    form.dataset.mode = 'edit';
    form.dataset.patientId = patientId;

    for (const [key, value] of Object.entries(patient)) {
        if (form.elements[key] && key !== 'hc' && key !== 'hospitalizationRecords') {
             // Manejar radios
            if (form.elements[key].length > 0 && form.elements[key][0].type === 'radio') {
                 form.elements[key].forEach(radio => {
                    if (radio.value === value) radio.checked = true;
                });
            } else {
                form.elements[key].value = value;
            }
        }
    }
}

// Función añadida para el botón "Eliminar"
function deletePatient(patientId) {
    if (confirm(`¿Está seguro de eliminar al paciente ID ${patientId}? Esta acción es irreversible.`)) {
        patients = patients.filter(p => p.id != patientId);
        savePatients();
        renderPatientList();
        renderGeneralPatientList();
        alert(`Paciente ID ${patientId} eliminado.`);
        if (currentPatientId == patientId) {
            currentPatientId = null;
            document.getElementById('historia-clinica-view').classList.add('hidden');
        }
    }
}

function renderPatientCard(patient, targetUl) {
    const li = document.createElement('li');
    li.innerHTML = `
        <span>
            <strong>ID ${patient.id} - ${patient.nombre}</strong> (${patient.especie}, ${patient.raza})<br>
            <small>Prop. ${patient.propietario} | Tel: ${patient.telefono1}</small>
        </span>
        <div>
            <button onclick="viewHistoriaClinica('${patient.id}')" class="btn-info">Ver HC</button>
            <button onclick="editPatient('${patient.id}')" class="btn-primary">Editar</button>
            <button onclick="deletePatient('${patient.id}')" class="btn-danger">Eliminar</button>
        </div>
    `;
    targetUl.appendChild(li);
}

function renderGeneralPatientList(filter = '') {
    const ul = document.getElementById('general-patients-ul');
    if (!ul) return;
    
    ul.innerHTML = '';
    const filteredPatients = patients.filter(p => 
        p.nombre.toLowerCase().includes(filter.toLowerCase()) || 
        String(p.id).includes(filter) ||
        p.propietario.toLowerCase().includes(filter.toLowerCase())
    ).sort((a, b) => a.id - b.id);

    if (filteredPatients.length === 0) {
        ul.innerHTML = '<li>No se encontraron pacientes.</li>';
        return;
    }

    filteredPatients.forEach(patient => renderPatientCard(patient, ul));
}

function renderPatientList(filter = '') {
    const ul = document.getElementById('patients-ul');
    if (!ul) return;
    
    ul.innerHTML = '';
    const recentPatients = patients.slice().reverse().filter(p => 
        p.nombre.toLowerCase().includes(filter.toLowerCase()) || 
        String(p.id).includes(filter)
    ).slice(0, 5); 

    if (recentPatients.length === 0) {
        ul.innerHTML = '<li>No hay pacientes recientes.</li>';
        return;
    }
    recentPatients.forEach(patient => renderPatientCard(patient, ul));
}

// Setup de listeners para búsqueda
function setupSearchListeners() {
    const generalSearch = document.getElementById('general-search');
    const patientSearch = document.getElementById('patient-search');
    
    if (generalSearch) {
        generalSearch.addEventListener('input', (e) => {
            renderGeneralPatientList(e.target.value);
        });
    }
    
    if (patientSearch) {
        patientSearch.addEventListener('input', (e) => {
            renderPatientList(e.target.value);
        });
    }
}

// --- HISTORIA CLÍNICA (HC) con NUEVO FORMATO ---

const HC_FIELDS = {
    'Anamnesia': [
        { name: 'anamnesia', label: 'Anamnesia', type: 'textarea', rows: 3, fullWidth: true }
    ],
    'Examen Físico': [
        { name: 'estadoConciencia', label: 'Estado de Conciencia', type: 'text' },
        { name: 'frecuenciaRespiratoria', label: 'Frecuencia Respiratoria', type: 'text' },
        { name: 'frecuenciaCardiaca', label: 'Frecuencia Cardíaca', type: 'text' },
        { name: 'temperatura', label: 'Temperatura', type: 'text' },
        { name: 'pulso', label: 'Pulso', type: 'text' },
        { name: 'condicionCorporal', label: 'Condición Corporal', type: 'text' },
        { name: 'membranasMucosas', label: 'Membranas Mucosas', type: 'text' },
        { name: 'tiempoLlenadoCapilar', label: 'Tiempo de Llenado Capilar', type: 'text' },
        { name: 'temperamento', label: 'Temperamento', type: 'text' }
    ],
    'Examen Físico Detallado': [
        { name: 'examenFisico', label: 'Examen Físico', type: 'textarea', rows: 3, fullWidth: true }
    ],
    'Diagnóstico': [
        { name: 'diagnosticosDiferenciales', label: 'Diagnósticos Diferenciales', type: 'textarea', rows: 2, fullWidth: true },
        { name: 'metodosDiagnosticos', label: 'Métodos Diagnósticos', type: 'textarea', rows: 2, fullWidth: true },
        { name: 'diagnosticoDefinitivo', label: 'Diagnóstico Definitivo', type: 'textarea', rows: 2, fullWidth: true }
    ],
    'Plan y Pronóstico': [
        { name: 'planTerapeutico', label: 'Plan Terapéutico', type: 'textarea', rows: 3, fullWidth: true },
        { name: 'pronostico', label: 'Pronóstico', type: 'text' },
        { name: 'observaciones', label: 'Observaciones', type: 'textarea', rows: 2, fullWidth: true }
    ]
};

function generateHCForm(patientId, mode = 'edit') {
    const patient = patients.find(p => p.id == patientId);
    if (!patient) return '';
    
    const hcData = patient.hc; 

    let html = '';
    
    for (const [sectionTitle, fields] of Object.entries(HC_FIELDS)) {
        html += `<h3>${sectionTitle}</h3>`;
        html += '<div class="two-columns">';
        
        fields.forEach(field => {
            let labelText = field.label;
            let inputTag;
            
            let value = hcData[field.name] || ''; 
            
            let readonly = mode === 'view' ? 'readonly' : '';
            let fullWidthClass = field.fullWidth ? 'full-width' : '';
            let type = field.type || 'text';
            let step = field.step ? `step="${field.step}"` : '';
            let rows = field.rows ? `rows="${field.rows}"` : '';

            if (type === 'textarea') {
                inputTag = `<textarea name="${field.name}" ${rows} ${readonly}>${value}</textarea>`;
            } else if (type === 'date' || type === 'number') {
                 inputTag = `<input type="${type}" name="${field.name}" ${step} value="${value}" ${readonly}>`;
            } else {
                inputTag = `<input type="text" name="${field.name}" value="${value}" ${readonly}>`;
            }

            html += `<label class="${fullWidthClass}">${labelText}: ${inputTag}</label>`;
        });
        html += '</div>';
    }

    // Información del Veterinario y Registro
    html += '<hr><h3>Información de Registro</h3>';
    html += '<div class="two-columns">';
    html += `<label>Veterinario a Cargo: <input type="text" name="veterinario" value="${hcData.veterinario || (localStorage.getItem('zonapet_currentUser') || '')}" readonly></label>`;
    html += `<label>Último Registro: <input type="text" name="registro" value="${hcData.registro || 'No registrado'}" readonly></label>`;
    html += '</div>';
    
    return html;
}

function viewHistoriaClinica(patientId) {
    const patient = patients.find(p => p.id == patientId);
    if (!patient) return;

    currentPatientId = patientId;
    showSection('historia-clinica-view');
    document.getElementById('hc-patient-name').textContent = `Historia Clínica: ID ${patient.id} - ${patient.nombre}`;
    
    const hcFormElement = document.getElementById('hc-form');
    hcFormElement.innerHTML = generateHCForm(patientId, 'edit'); 
}

function saveHCData() {
    if (!currentPatientId) return alert('Debe seleccionar un paciente primero.');
    
    const patientIndex = patients.findIndex(p => p.id == currentPatientId);
    if (patientIndex === -1) return;

    const hcForm = document.getElementById('hc-form');
    const formData = new FormData(hcForm);
    const updatedHC = patients[patientIndex].hc;

    for (const [key, value] of formData.entries()) {
        updatedHC[key] = value;
    }
    
    updatedHC.registro = new Date().toLocaleString();
    
    if (hcForm.elements['registro']) {
        hcForm.elements['registro'].value = updatedHC.registro;
    }

    patients[patientIndex].hc = updatedHC;
    savePatients();
    alert('Historia Clínica guardada con éxito.');
}

function downloadPDF() {
    if (!currentPatientId) return alert('No hay Historia Clínica cargada para descargar.');

    const patient = patients.find(p => p.id == currentPatientId);
    const filename = `HC_ZONAPET_${patient.id}_${patient.nombre}.pdf`;

    const doc = new window.jspdf.jsPDF();
    const margin = 15;
    let y = margin;
    const lineSpacing = 7;
    const maxLineWidth = doc.internal.pageSize.width - 2 * margin;

    // Título y datos del paciente
    doc.setFontSize(16).setFont(undefined, 'bold');
    doc.text("Historia Clínica ZONA PET", margin, y);
    y += lineSpacing;

    doc.setFontSize(12).setFont(undefined, 'normal');
    doc.text(`Paciente: ${patient.nombre} (ID: ${patient.id}) - Especie: ${patient.especie}`, margin, y);
    y += lineSpacing;
    doc.text(`Propietario: ${patient.propietario} - Tel: ${patient.telefono1}`, margin, y);
    y += lineSpacing * 2;

    // Contenido de la HC
    doc.setFontSize(10).setFont(undefined, 'normal');
    
    const hcData = patient.hc;
    
    for (const [sectionTitle, fields] of Object.entries(HC_FIELDS)) {
        doc.setFontSize(12).setFont(undefined, 'bold');
        y += lineSpacing;
        if (y > doc.internal.pageSize.height - margin * 4) {
             doc.addPage();
             y = margin;
        }
        doc.text(sectionTitle.toUpperCase(), margin, y);
        y += lineSpacing / 2;
        doc.line(margin, y, doc.internal.pageSize.width - margin, y);
        y += lineSpacing;
        doc.setFontSize(10).setFont(undefined, 'normal');
        
        fields.forEach(field => {
            let labelText = field.label;
            let value = hcData[field.name] || '-';
            
            const textLines = doc.splitTextToSize(`${labelText}: ${value}`, maxLineWidth);
            textLines.forEach(line => {
                if (y > doc.internal.pageSize.height - margin) {
                    doc.addPage();
                    y = margin;
                }
                doc.text(line, margin, y);
                y += lineSpacing;
            });
        });
        y += lineSpacing / 2;
    }
    
    // Información de registro
    doc.setFontSize(10).setFont(undefined, 'normal');
    if (y > doc.internal.pageSize.height - margin * 4) { doc.addPage(); y = margin; }
    doc.text(`Veterinario a Cargo: ${hcData.veterinario || 'N/A'}`, margin, y);
    y += lineSpacing;
    doc.text(`Último Registro: ${hcData.registro || 'No registrado'}`, margin, y);

    doc.save(filename);
}

// --- GESTIÓN DE INVENTARIO ---

function showNewInventoryForm() {
    document.getElementById('new-inventory-form').classList.remove('hidden');
    document.getElementById('inventory-form').reset();
    document.getElementById('inventory-form').dataset.mode = 'create';
    document.getElementById('item-type').value = 'medication';
    toggleInventoryFields(); 
}

function toggleInventoryFields() {
    const itemType = document.getElementById('item-type').value;
    const medFields = document.getElementById('medication-fields');
    const prodServFields = document.getElementById('product-service-fields');
    const stockInput = document.getElementById('inventory-form').elements['stock'];

    medFields.classList.add('hidden');
    prodServFields.classList.add('hidden');
    stockInput.closest('label').classList.remove('hidden');

    if (itemType === 'medication') {
        medFields.classList.remove('hidden');
    } else if (itemType === 'product') {
        prodServFields.classList.remove('hidden');
    } else if (itemType === 'service') {
        prodServFields.classList.remove('hidden');
        stockInput.closest('label').classList.add('hidden');
    }
}

// Setup para inventory form
function setupInventoryFormListener() {
    const inventoryForm = document.getElementById('inventory-form');
    if (inventoryForm) {
        inventoryForm.addEventListener('submit', function(event) {
            event.preventDefault();
            const formData = new FormData(event.target);
            const itemData = Object.fromEntries(formData.entries());
            const formMode = event.target.dataset.mode;
            const itemId = event.target.dataset.itemId;

            itemData.precio = parseInt(itemData.precio || 0);
            itemData.stock = itemData.type !== 'service' ? parseInt(itemData.stock || 0) : null;
            itemData.id = itemId || Date.now();

            if (formMode === 'create') {
                if (itemData.type === 'medication') {
                    medications.push(itemData);
                    saveMedications();
                } else {
                    products.push(itemData);
                    saveProducts();
                }
                alert(`Ítem de inventario: ${itemData.nombre} (${itemData.type}) creado con éxito.`);
                
            } else if (formMode === 'edit') {
                if (itemData.type === 'medication') {
                    const index = medications.findIndex(m => m.id == itemId);
                    if (index !== -1) medications[index] = itemData;
                    saveMedications();
                } else {
                    const index = products.findIndex(p => p.id == itemId);
                    if (index !== -1) products[index] = itemData;
                    saveProducts();
                }
                alert(`Ítem de inventario: ${itemData.nombre} (${itemData.type}) editado con éxito.`);
            }

            event.target.reset();
            document.getElementById('new-inventory-form').classList.add('hidden');
            renderInventoryList();
            populateMedicationSelect('med-select'); 
        });
    }
}

function editInventoryItem(itemId, itemType) {
    const isMedication = itemType === 'medication';
    const item = isMedication 
        ? medications.find(m => m.id == itemId)
        : products.find(p => p.id == itemId);
        
    if (!item) return;

    showSection('inventario');
    document.getElementById('new-inventory-form').classList.remove('hidden');
    const form = document.getElementById('inventory-form');
    form.dataset.mode = 'edit';
    form.dataset.itemId = itemId;

    document.getElementById('item-type').value = itemType;
    toggleInventoryFields();

    for (const [key, value] of Object.entries(item)) {
        if (form.elements[key]) {
            form.elements[key].value = value;
        }
    }
}

function renderInventoryList() {
    const ul = document.getElementById('inventory-ul');
    if (!ul) return;
    
    ul.innerHTML = '';
    
    const allItems = [
        ...medications.map(m => ({ ...m, type: 'medication' })), 
        ...products.map(p => ({ ...p, type: p.type || (p.stock !== null && p.stock !== undefined ? 'product' : 'service') })) 
    ].sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));

    if (allItems.length === 0) {
        ul.innerHTML = '<li>No hay ítems en el inventario.</li>';
        return;
    }
    
    allItems.forEach(item => {
        const li = document.createElement('li');
        const typeLabel = item.type === 'medication' ? 'Medicamento' : (item.type === 'product' ? 'Producto' : 'Servicio');
        const stockInfo = item.type !== 'service' ? ` | Stock: ${item.stock}` : '';
        const detail = item.type === 'medication' ? `Principio Activo: ${item.activo}` : `Detalle: ${(item.descripcion || '').substring(0, 50)}...`;
        
        li.innerHTML = `
            <span>
                <strong>[${typeLabel}] ${item.nombre}</strong> (${formatCurrency(item.precio)})${stockInfo}
                <br><small>${detail}</small>
            </span>
            <div>
                <button onclick="editInventoryItem('${item.id}', '${item.type}')" class="btn-primary">Editar</button>
                <button onclick="deleteInventoryItem('${item.id}', '${item.type}')" class="btn-danger">Eliminar</button>
            </div>
        `;
        ul.appendChild(li);
    });
}

function deleteInventoryItem(itemId, itemType) {
    if (confirm(`¿Está seguro de eliminar el ítem ID ${itemId} (${itemType})? Esta acción es irreversible.`)) {
        if (itemType === 'medication') {
            medications = medications.filter(m => m.id != itemId);
            saveMedications();
        } else {
            products = products.filter(p => p.id != itemId);
            saveProducts();
        }
        renderInventoryList();
        populateMedicationSelect('med-select'); 
        alert(`Ítem eliminado.`);
    }
}

// --- GESTIÓN DE HOSPITALIZACIÓN ---

function showAdmissionForm() {
    document.getElementById('admission-form').classList.remove('hidden');
    document.getElementById('hosp-admission-form').classList.add('hidden');
    document.getElementById('hosp-search-results').innerHTML = '';
    document.getElementById('hosp-patient-search').value = '';
}

// Setup hospitalization listeners
function setupHospitalizationListeners() {
    const hospPatientSearch = document.getElementById('hosp-patient-search');
    if (hospPatientSearch) {
        hospPatientSearch.addEventListener('input', (e) => {
            const filter = e.target.value.toLowerCase();
            const resultsDiv = document.getElementById('hosp-search-results');
            resultsDiv.innerHTML = '';

            if (filter.length < 2) return;

            const filteredPatients = patients.filter(p => 
                p.nombre.toLowerCase().includes(filter) || 
                String(p.id).includes(filter)
            ).slice(0, 5);

            if (filteredPatients.length === 0) {
                resultsDiv.innerHTML = '<p>No se encontraron pacientes.</p>';
                return;
            }

            filteredPatients.forEach(patient => {
                const p = document.createElement('p');
                p.textContent = `${patient.nombre} (ID: ${patient.id})`;
                p.style.cursor = 'pointer';
                p.style.padding = '5px';
                p.style.borderBottom = '1px solid #eee';
                p.onclick = () => {
                    document.getElementById('hosp-patient-id').value = patient.id;
                    document.getElementById('hosp-patient-name').value = patient.nombre;
                    document.getElementById('hosp-admission-form').classList.remove('hidden');
                    resultsDiv.innerHTML = '';
                    document.getElementById('hosp-patient-search').value = '';
                };
                resultsDiv.appendChild(p);
            });
        });
    }
    
    const hospAdmissionForm = document.getElementById('hosp-admission-form');
    if (hospAdmissionForm) {
        hospAdmissionForm.addEventListener('submit', function(event) {
            event.preventDefault();
            const patientId = document.getElementById('hosp-patient-id').value;
            const admissionTime = this.elements['admissionTime'].value;
            const reason = this.elements['reason'].value;
            const patient = patients.find(p => p.id == patientId);

            if (hospitalized.some(h => h.patientId == patientId)) {
                alert('Este paciente ya se encuentra hospitalizado.');
                return;
            }

            const newAdmission = {
                patientId: patientId,
                patientName: patient.nombre,
                ownerName: patient.propietario,
                admissionTime: admissionTime,
                reason: reason,
                status: 'Hospitalizado',
                records: []
            };

            hospitalized.push(newAdmission);
            saveHospitalized();
            alert(`Paciente ${patient.nombre} admitido a hospitalización.`);
            
            this.reset();
            document.getElementById('admission-form').classList.add('hidden');
            renderHospitalizedList();
        });
    }
}

function renderHospitalizedList() {
    const ul = document.getElementById('hosp-patients-ul');
    if (!ul) return;
    
    ul.innerHTML = '';
    if (hospitalized.length === 0) {
        ul.innerHTML = '<li>No hay pacientes hospitalizados actualmente.</li>';
        return;
    }
    hospitalized.forEach(hosp => {
        const li = document.createElement('li');
        li.innerHTML = `
            <span>
                <strong>ID ${hosp.patientId} - ${hosp.patientName}</strong> 
                <br><small>Ingreso: ${new Date(hosp.admissionTime).toLocaleString()} | Motivo: ${hosp.reason.substring(0, 30)}...</small>
            </span>
            <div>
                <button onclick="viewHospRecord('${hosp.patientId}')" class="btn-info">Evolución</button>
                <button onclick="dischargePatient('${hosp.patientId}')" class="btn-danger">Dar Alta</button>
            </div>
        `;
        ul.appendChild(li);
    });
}

function viewHospRecord(patientId) {
    const hosp = hospitalized.find(h => h.patientId == patientId);
    if (!hosp) return;

    currentPatientId = patientId;
    document.getElementById('hosp-record-view').classList.remove('hidden');
    document.getElementById('hosp-record-title').textContent = `Registro de Evolución - ${hosp.patientName} (ID: ${hosp.patientId})`;

    document.getElementById('hosp-record-form').reset();
    document.getElementById('hosp-record-form').elements['temp'].value = '';
    document.getElementById('hosp-record-form').elements['fc'].value = '';
    document.getElementById('hosp-record-form').elements['fr'].value = '';
    document.getElementById('hosp-record-form').elements['mucosas'].value = '';
    
    renderHospLog(patientId);
}

function saveHospRecord() {
    if (!currentPatientId) return alert('No hay paciente de hospitalización seleccionado.');

    const hospIndex = hospitalized.findIndex(h => h.patientId == currentPatientId);
    if (hospIndex === -1) return;

    const recordForm = document.getElementById('hosp-record-form');
    const formData = new FormData(recordForm);
    const newRecord = Object.fromEntries(formData.entries());
    
    newRecord.timestamp = new Date().toLocaleString();
    newRecord.veterinarian = localStorage.getItem('zonapet_currentUser') || 'Desconocido';

    hospitalized[hospIndex].records.push(newRecord);
    saveHospitalized();
    alert('Registro de evolución guardado con éxito.');
    
    renderHospLog(currentPatientId);
    recordForm.reset();
}

function renderHospLog(patientId) {
    const hosp = hospitalized.find(h => h.patientId == patientId);
    const logDiv = document.getElementById('hosp-log-history');
    if (!logDiv) return;
    
    logDiv.innerHTML = '';

    if (!hosp || hosp.records.length === 0) {
        logDiv.innerHTML = '<p style="color: gray;">No hay registros de evolución.</p>';
        return;
    }

    hosp.records.slice().reverse().forEach(record => {
        const div = document.createElement('div');
        div.innerHTML = `
            <strong>${record.timestamp} - Vet: ${record.veterinarian}</strong>
            <p><strong>Signos:</strong> T: ${record.temp}°C, FC: ${record.fc} lpm, FR: ${record.fr} rpm, Mucosas: ${record.mucosas}</p>
            <p><strong>Medicación:</strong> ${record.medicationLog || 'N/A'}</p>
            <p><strong>Notas:</strong> ${record.notes || 'N/A'}</p>
        `;
        logDiv.appendChild(div);
    });
}

function dischargePatient(patientId) {
    if (confirm(`¿Está seguro de dar de alta al paciente ID ${patientId}?`)) {
        hospitalized = hospitalized.filter(h => h.patientId != patientId);
        saveHospitalized();
        renderHospitalizedList();
        alert(`Paciente ID ${patientId} dado de alta.`);
        document.getElementById('hosp-record-view').classList.add('hidden');
    }
}

// --- GESTIÓN DE RECETAS MÉDICAS ---

function populateMedicationSelect(selectId) {
    const select = document.getElementById(selectId);
    if (!select) return;
    
    select.innerHTML = '<option value="">-- Seleccionar Medicamento --</option>';
    medications.forEach(med => {
        const option = document.createElement('option');
        option.value = med.id;
        option.textContent = `${med.nombre} (${med.activo} ${med.concentracion})`;
        select.appendChild(option);
    });
}

let currentRecipeItems = [];
let currentRecipePatient = null;

// Setup recipe listeners
function setupRecipeListeners() {
    const recipePatientSearch = document.getElementById('recipe-patient-search');
    if (recipePatientSearch) {
        recipePatientSearch.addEventListener('input', (e) => {
            const filter = e.target.value.toLowerCase();
            const resultsDiv = document.getElementById('recipe-search-results');
            resultsDiv.innerHTML = '';
            document.getElementById('recipe-generator').classList.add('hidden');
            currentRecipePatient = null;

            if (filter.length < 2) return;

            const filteredPatients = patients.filter(p => 
                p.nombre.toLowerCase().includes(filter) || 
                String(p.id).includes(filter)
            ).slice(0, 5);

            if (filteredPatients.length === 0) return;

            filteredPatients.forEach(patient => {
                const p = document.createElement('p');
                p.textContent = `${patient.nombre} (ID: ${patient.id}) - Prop. ${patient.propietario}`;
                p.style.cursor = 'pointer';
                p.style.padding = '5px';
                p.style.borderBottom = '1px solid #eee';
                p.onclick = () => {
                    currentRecipePatient = patient;
                    document.getElementById('recipe-patient-title').textContent = `Receta para: ${patient.nombre} (ID: ${patient.id})`;
                    document.getElementById('recipe-generator').classList.remove('hidden');
                    resultsDiv.innerHTML = '';
                    document.getElementById('recipe-patient-search').value = '';
                    currentRecipeItems = [];
                    renderRecipeItems();
                };
                resultsDiv.appendChild(p);
            });
        });
    }
}

function addMedToRecipe() {
    const medId = document.getElementById('med-select').value;
    const dosage = document.getElementById('med-dosage').value;
    const frequency = document.getElementById('med-frequency').value;
    const duration = document.getElementById('med-duration').value;
    
    if (!medId || !dosage || !frequency || !duration) {
        return alert('Debe completar todos los campos del medicamento.');
    }

    const med = medications.find(m => m.id == medId);
    if (!med) return;

    const newItem = {
        name: med.nombre,
        active: med.activo,
        dosage: dosage,
        frequency: frequency,
        duration: duration,
        id: Date.now()
    };
    
    currentRecipeItems.push(newItem);
    renderRecipeItems();

    document.getElementById('med-select').value = '';
    document.getElementById('med-dosage').value = '';
    document.getElementById('med-frequency').value = '';
    document.getElementById('med-duration').value = '';
}

function removeRecipeItem(itemId) {
    currentRecipeItems = currentRecipeItems.filter(item => item.id != itemId);
    renderRecipeItems();
}

function renderRecipeItems() {
    const listDiv = document.getElementById('recipe-med-list');
    if (!listDiv) return;
    
    listDiv.innerHTML = '';

    if (currentRecipeItems.length === 0) {
        listDiv.innerHTML = '<p style="color: gray;">No hay medicamentos agregados.</p>';
        return;
    }

    currentRecipeItems.forEach(item => {
        const div = document.createElement('div');
        div.style.display = 'flex';
        div.style.justifyContent = 'space-between';
        div.style.alignItems = 'center';
        div.innerHTML = `
            <span>
                <strong>${item.name}</strong> (${item.dosage} ${item.frequency} por ${item.duration})
            </span>
            <button onclick="removeRecipeItem('${item.id}')" class="btn-danger" style="padding: 5px 10px; font-size: 0.8em;">X</button>
        `;
        listDiv.appendChild(div);
    });
}

function generateRecipePDF() {
    if (!currentRecipePatient || currentRecipeItems.length === 0) {
        return alert('Debe seleccionar un paciente y agregar al menos un medicamento.');
    }
    
    const form = document.getElementById('recipe-form');
    const observations = form.elements['observations'].value;
    const date = form.elements['date'].value;
    const veterinarian = form.elements['veterinarian'].value;

    const filename = `RECETA_ZONAPET_${currentRecipePatient.id}_${currentRecipePatient.nombre}.pdf`;

    const doc = new window.jspdf.jsPDF();
    const margin = 15;
    let y = margin;
    const lineSpacing = 6;
    const maxLineWidth = doc.internal.pageSize.width - 2 * margin;

    // Encabezado
    doc.setFontSize(18).setFont(undefined, 'bold');
    doc.text("RECETA MÉDICA - ZONA PET", margin, y);
    y += lineSpacing * 2;

    // Datos del Paciente y Dueño
    doc.setFontSize(10).setFont(undefined, 'normal');
    doc.text(`Fecha: ${date}`, margin, y);
    y += lineSpacing;
    doc.text(`Veterinario: ${veterinarian}`, margin, y);
    y += lineSpacing;
    doc.text(`Paciente: ${currentRecipePatient.nombre} (ID: ${currentRecipePatient.id})`, margin, y);
    y += lineSpacing;
    doc.text(`Propietario: ${currentRecipePatient.propietario} - Tel: ${currentRecipePatient.telefono1}`, margin, y);
    y += lineSpacing * 2;

    // Fórmula
    doc.setFontSize(14).setFont(undefined, 'bold');
    doc.text("Fórmula Farmacológica:", margin, y);
    y += lineSpacing;

    doc.setFontSize(10).setFont(undefined, 'normal');
    currentRecipeItems.forEach((item, index) => {
        const textLines = doc.splitTextToSize(
            `${index + 1}. **${item.name}** (${item.active}): Suministrar ${item.dosage} cada ${item.frequency} por ${item.duration}.`, 
            maxLineWidth
        );
        textLines.forEach(line => {
            if (y > doc.internal.pageSize.height - margin) {
                doc.addPage();
                y = margin;
            }
            doc.text(line, margin, y);
            y += lineSpacing;
        });
        y += lineSpacing / 2;
    });
    
    y += lineSpacing;
    // Observaciones
    doc.setFontSize(12).setFont(undefined, 'bold');
    doc.text("Indicaciones/Observaciones:", margin, y);
    y += lineSpacing;
    doc.setFontSize(10).setFont(undefined, 'normal');
    const obsLines = doc.splitTextToSize(observations || 'No hay indicaciones especiales.', maxLineWidth);
    obsLines.forEach(line => {
        if (y > doc.internal.pageSize.height - margin) {
            doc.addPage();
            y = margin;
        }
        doc.text(line, margin, y);
        y += lineSpacing;
    });

    // Pie de página (Simulación de Firma)
    y = doc.internal.pageSize.height - 30;
    doc.line(margin, y, 100, y);
    y += lineSpacing;
    doc.text(`Firma y Sello: ${veterinarian}`, margin, y);

    doc.save(filename);
}

// --- GESTIÓN DE CALENDARIO ---

// Setup calendar listeners
function setupCalendarListeners() {
    const calendarPatientSearch = document.getElementById('calendar-patient-search');
    if (calendarPatientSearch) {
        calendarPatientSearch.addEventListener('input', (e) => {
            const filter = e.target.value.toLowerCase();
            // Create a results div if it doesn't exist
            let resultsDiv = document.querySelector('#calendar-patient-search + div');
            if (!resultsDiv) {
                resultsDiv = document.createElement('div');
                resultsDiv.style.marginBottom = '15px';
                calendarPatientSearch.insertAdjacentElement('afterend', resultsDiv);
            }
            resultsDiv.innerHTML = '';

            if (filter.length < 2) return;

            const filteredPatients = patients.filter(p => 
                p.nombre.toLowerCase().includes(filter) || 
                String(p.id).includes(filter)
            ).slice(0, 5);

            if (filteredPatients.length === 0) return;

            filteredPatients.forEach(patient => {
                const p = document.createElement('p');
                p.textContent = `${patient.nombre} (ID: ${patient.id}) - Prop. ${patient.propietario}`;
                p.style.cursor = 'pointer';
                p.style.padding = '5px';
                p.style.borderBottom = '1px solid #eee';
                p.onclick = () => {
                    document.getElementById('appointment-patient-id').value = patient.id;
                    document.getElementById('appointment-patient-name').value = patient.nombre;
                    document.getElementById('new-appointment-form').classList.remove('hidden');
                    resultsDiv.innerHTML = '';
                    document.getElementById('calendar-patient-search').value = '';
                };
                resultsDiv.appendChild(p);
            });
        });
    }
    
    const appointmentForm = document.getElementById('appointment-form');
    if (appointmentForm) {
        appointmentForm.addEventListener('submit', function(event) {
            event.preventDefault();
            const formData = new FormData(event.target);
            const appointmentData = Object.fromEntries(formData.entries());
            
            const newAppointment = {
                id: Date.now(),
                ...appointmentData,
                datetime: new Date(appointmentData.datetime).toISOString()
            };
            
            appointments.push(newAppointment);
            saveAppointments();
            alert(`Cita programada con éxito para ${appointmentData.nombre} el ${new Date(newAppointment.datetime).toLocaleString()}.`);

            event.target.reset();
            document.getElementById('new-appointment-form').classList.add('hidden');
            renderAppointmentList();
        });
    }
}

function showNewAppointmentForm() {
    document.getElementById('new-appointment-form').classList.remove('hidden');
    document.getElementById('appointment-form').reset();
    document.getElementById('appointment-form').elements['veterinario'].value = localStorage.getItem('zonapet_currentUser') || '';
}

function renderAppointmentList() {
    const ul = document.getElementById('appointment-list');
    if (!ul) return;
    
    ul.innerHTML = '';
    
    const sortedAppointments = appointments.filter(a => new Date(a.datetime) > new Date())
        .sort((a, b) => new Date(a.datetime) - new Date(b.datetime))
        .slice(0, 10);

    if (sortedAppointments.length === 0) {
        ul.innerHTML = '<li>No hay citas próximas programadas.</li>';
        return;
    }

    sortedAppointments.forEach(app => {
        const dateStr = new Date(app.datetime).toLocaleString();
        const li = document.createElement('li');
        li.innerHTML = `
            <span>
                <strong>${dateStr}</strong> - ${app.motivo}
                <br><small>Paciente: ${app.nombre} (ID: ${app.patientId}) | Vet: ${app.veterinario}</small>
            </span>
            <div>
                <button onclick="cancelAppointment('${app.id}')" class="btn-danger">Cancelar</button>
            </div>
        `;
        ul.appendChild(li);
    });
}

function cancelAppointment(appId) {
    if (confirm(`¿Está seguro de cancelar esta cita?`)) {
        appointments = appointments.filter(app => app.id != appId);
        saveAppointments();
        renderAppointmentList();
        alert('Cita cancelada.');
    }
}

// --- GESTIÓN DE FACTURACIÓN ---

let currentBillingItems = [];
let currentBillingPatient = null;
let currentSelectedInventoryItem = null;

// Setup billing listeners
function setupBillingListeners() {
    const billingPatientSearch = document.getElementById('billing-patient-search');
    if (billingPatientSearch) {
        billingPatientSearch.addEventListener('input', (e) => {
            const filter = e.target.value.toLowerCase();
            const resultsDiv = document.getElementById('billing-search-results');
            resultsDiv.innerHTML = '';
            document.getElementById('billing-view').classList.add('hidden');
            currentBillingPatient = null;

            if (filter.length < 2) return;

            const filteredPatients = patients.filter(p => 
                p.nombre.toLowerCase().includes(filter) || 
                String(p.id).includes(filter) ||
                p.propietario.toLowerCase().includes(filter)
            ).slice(0, 5);

            if (filteredPatients.length === 0) return;

            filteredPatients.forEach(patient => {
                const p = document.createElement('p');
                p.textContent = `Paciente: ${patient.nombre} | Prop: ${patient.propietario}`;
                p.style.cursor = 'pointer';
                p.style.padding = '5px';
                p.style.borderBottom = '1px solid #eee';
                p.onclick = () => {
                    currentBillingPatient = patient;
                    document.getElementById('billing-title').textContent = `Factura para: ${patient.propietario} (Paciente: ${patient.nombre})`;
                    document.getElementById('billing-view').classList.remove('hidden');
                    resultsDiv.innerHTML = '';
                    document.getElementById('billing-patient-search').value = '';
                    clearBilling();
                };
                resultsDiv.appendChild(p);
            });
        });
    }
    
    const itemDescriptionSearch = document.getElementById('item-description-search');
    if (itemDescriptionSearch) {
        itemDescriptionSearch.addEventListener('input', (e) => {
            const filter = e.target.value.toLowerCase();
            const resultsDiv = document.getElementById('inventory-search-results');
            resultsDiv.innerHTML = '';
            resultsDiv.style.display = 'none';
            currentSelectedInventoryItem = null;

            if (filter.length < 2) return;

            const allInventory = [
                ...medications.map(m => ({ ...m, type: 'medication', description: `${m.nombre} (${m.activo})` })), 
                ...products.map(p => ({ ...p, type: p.type || (p.stock !== null ? 'product' : 'service'), description: p.nombre }))
            ].filter(item => item.nombre.toLowerCase().includes(filter) || item.description.toLowerCase().includes(filter));

            if (allInventory.length === 0) {
                resultsDiv.innerHTML = '<p style="color: gray;">No se encontró en inventario. Ingreso manual permitido.</p>';
                resultsDiv.style.display = 'block';
                document.getElementById('item-price').value = '';
                return;
            }
            
            resultsDiv.style.display = 'block';

            allInventory.slice(0, 5).forEach(item => {
                const p = document.createElement('div');
                p.textContent = `[${item.type.charAt(0).toUpperCase()}] ${item.description} - ${formatCurrency(item.precio)}`;
                p.style.cursor = 'pointer';
                p.style.padding = '5px';
                p.style.borderBottom = '1px dotted #ddd';
                p.onmouseover = () => p.style.backgroundColor = '#eee';
                p.onmouseout = () => p.style.backgroundColor = 'transparent';
                
                p.onclick = () => {
                    currentSelectedInventoryItem = item;
                    document.getElementById('item-description-search').value = item.nombre;
                    document.getElementById('item-price').value = item.precio;
                    resultsDiv.style.display = 'none';
                };
                resultsDiv.appendChild(p);
            });
        });
    }
}

function addItemToBill() {
    let description = document.getElementById('item-description-search').value.trim();
    let price = parseInt(document.getElementById('item-price').value);

    if (!description || isNaN(price) || price <= 0) {
        return alert('Debe ingresar una descripción y un precio válido.');
    }
    
    const newItem = {
        id: Date.now(),
        description: description,
        price: price,
        inventoryId: currentSelectedInventoryItem ? currentSelectedInventoryItem.id : null, 
        inventoryType: currentSelectedInventoryItem ? currentSelectedInventoryItem.type : null 
    };
    
    currentBillingItems.push(newItem);
    renderBillingItems();

    document.getElementById('item-description-search').value = '';
    document.getElementById('item-price').value = '';
    document.getElementById('inventory-search-results').innerHTML = '';
    document.getElementById('inventory-search-results').style.display = 'none';
    currentSelectedInventoryItem = null;
}

function removeBillingItem(itemId) {
    currentBillingItems = currentBillingItems.filter(item => item.id != itemId);
    renderBillingItems();
}

function renderBillingItems() {
    const tbody = document.getElementById('billing-items-tbody');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    let total = 0;

    if (currentBillingItems.length === 0) {
        tbody.innerHTML = '<tr><td colspan="3" style="text-align: center; color: gray;">No hay ítems en la factura.</td></tr>';
    } else {
        currentBillingItems.forEach(item => {
            total += item.price;
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${item.description}</td>
                <td>${formatCurrency(item.price)}</td>
                <td><button onclick="removeBillingItem('${item.id}')" class="btn-danger">Quitar</button></td>
            `;
            tbody.appendChild(tr);
        });
    }

    const totalElement = document.getElementById('billing-total-amount');
    if (totalElement) {
        totalElement.textContent = formatCurrency(total);
    }
}

function clearBilling() {
    currentBillingItems = [];
    renderBillingItems();
    lastBillNumber = parseInt(localStorage.getItem('zonapet_lastBillNumber')) || 0;
    const billNumberElement = document.getElementById('bill-number');
    if (billNumberElement) {
        billNumberElement.value = `FACT-${String(lastBillNumber + 1).padStart(4, '0')}`;
    }
}

function updateInventoryStock() {
    currentBillingItems.forEach(item => {
        if (item.inventoryId && (item.inventoryType === 'medication' || item.inventoryType === 'product')) {
            const inventoryList = item.inventoryType === 'medication' ? medications : products;
            const index = inventoryList.findIndex(i => i.id == item.inventoryId);
            if (index !== -1 && inventoryList[index].stock > 0) {
                inventoryList[index].stock -= 1; 
            }
        }
    });
    saveMedications();
    saveProducts();
}

function generateBillingPDF() {
    if (!currentBillingPatient || currentBillingItems.length === 0) {
        return alert('Debe seleccionar un paciente y agregar al menos un ítem a la factura.');
    }
    
    updateInventoryStock();

    lastBillNumber++;
    localStorage.setItem('zonapet_lastBillNumber', lastBillNumber);
    const billNumber = `FACT-${String(lastBillNumber).padStart(4, '0')}`;
    const totalAmount = currentBillingItems.reduce((sum, item) => sum + item.price, 0);

    const filename = `FACTURA_ZONAPET_${billNumber}.pdf`;

    const doc = new window.jspdf.jsPDF();
    const margin = 15;
    let y = margin;
    const lineSpacing = 6;
    
    // Título y Datos de la Clínica
    doc.setFontSize(18).setFont(undefined, 'bold');
    doc.text("Factura - ZONA PET", margin, y);
    y += lineSpacing;
    doc.setFontSize(10).setFont(undefined, 'normal');
    doc.text("Veterinaria ZONA PET | Nit: XXX.XXX.XXX-X", margin, y);
    y += lineSpacing;
    doc.text(`Email Soporte: ${SUPPORT_EMAIL}`, margin, y);
    y += lineSpacing * 2;

    // Datos de la Factura y Cliente
    doc.setFontSize(12).setFont(undefined, 'bold');
    doc.text(`N° Factura: ${billNumber}`, margin, y);
    doc.text(`Fecha: ${document.getElementById('bill-date').value}`, doc.internal.pageSize.width / 2, y);
    y += lineSpacing * 2;
    
    doc.setFontSize(10).setFont(undefined, 'normal');
    doc.text(`Cliente: ${currentBillingPatient.propietario} (Documento: ${currentBillingPatient.documento || 'N/A'})`, margin, y);
    y += lineSpacing;
    doc.text(`Paciente: ${currentBillingPatient.nombre} (${currentBillingPatient.especie})`, margin, y);
    y += lineSpacing * 2;

    // Tabla de Ítems
    const headers = [["Descripción", "Precio"]];
    const data = currentBillingItems.map(item => [item.description, formatCurrency(item.price)]);
    
    doc.autoTable({
        startY: y,
        head: headers,
        body: data,
        theme: 'striped',
        styles: { fontSize: 10, cellPadding: 2 },
        headStyles: { fillColor: [17, 75, 98] },
        margin: { left: margin, right: margin }
    });

    y = doc.autoTable.previous.finalY + lineSpacing * 2;
    
    // Total
    doc.setFontSize(14).setFont(undefined, 'bold');
    doc.text("TOTAL A PAGAR:", doc.internal.pageSize.width - 70, y);
    doc.text(formatCurrency(totalAmount), doc.internal.pageSize.width - margin, y, { align: 'right' });
    y += lineSpacing * 2;

    // Nota
    doc.setFontSize(10).setFont(undefined, 'normal');
    doc.text("Gracias por su confianza.", margin, y);

    doc.save(filename);
    
    document.getElementById('billing-view').classList.add('hidden');
    document.getElementById('billing-search-results').innerHTML = '';
    renderInventoryList();
}

// --- INICIALIZACIÓN COMPLETA ---
document.addEventListener('DOMContentLoaded', function() {
    console.log('🔧 Inicializando ZONA PET...');
    
    try {
        // Verificar si hay sesión activa
        const sessionToken = localStorage.getItem('zonapet_sessionToken');
        if (sessionToken) {
            console.log('✅ Sesión activa encontrada, redirigiendo a la aplicación...');
            document.getElementById('auth-screen').classList.add('hidden');
            document.getElementById('main-app').classList.remove('hidden');
            initializeApp();
        } else {
            console.log('ℹ️ No hay sesión activa, mostrando pantalla de login...');
        }

        // Registrar event listeners para formularios de autenticación
        const loginForm = document.getElementById('login-form');
        const registerForm = document.getElementById('register-form');
        const recoveryForm = document.getElementById('recovery-form');
        const logoutBtn = document.getElementById('logout-btn');

        if (loginForm) {
            loginForm.addEventListener('submit', handleLogin);
            console.log('✅ Login form listener registrado');
        } else {
            console.error('❌ No se encontró el login form');
        }

        if (registerForm) {
            registerForm.addEventListener('submit', handleRegister);
            console.log('✅ Register form listener registrado');
        } else {
            console.error('❌ No se encontró el register form');
        }

        if (recoveryForm) {
            recoveryForm.addEventListener('submit', handleRecovery);
            console.log('✅ Recovery form listener registrado');
        } else {
            console.error('❌ No se encontró el recovery form');
        }

        if (logoutBtn) {
            logoutBtn.addEventListener('click', handleLogout);
            console.log('✅ Logout button listener registrado');
        } else {
            console.error('❌ No se encontró el logout button');
        }

        // Setup de otros listeners
        setupPatientFormListener();
        setupInventoryFormListener();
        setupSearchListeners();
        setupHospitalizationListeners();
        setupRecipeListeners();
        setupCalendarListeners();
        setupBillingListeners();
        
        // Inicializar campos de inventario
        const itemTypeSelect = document.getElementById('item-type');
        if (itemTypeSelect) {
            itemTypeSelect.addEventListener('change', toggleInventoryFields);
        }
        
        console.log('✅ ZONA PET inicializado correctamente');
        
    } catch (error) {
        console.error('❌ Error durante la inicialización:', error);
    }
});