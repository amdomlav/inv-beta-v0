/* Zonas de actuación facilitadas por la coordinación de AGAO0208 (27-11-2026). Códigos 0 a 36. */
window.INV_ZONAS = [
 {c:0, n:"Invernadero Municipal y Centro de Desinfección", s:"50 invernadero, 60 + 150 exterior, 120 umbráculo", l:"C/ Ronda de Segura de León y C/ Las Moreras"},
 {c:1, n:"Recinto del Polideportivo Municipal", s:"1.003", l:"C/ El Labrador, 37, esquina a C/ Juan Pablo II"},
 {c:2, n:"Calle Eduardo Naranjo, mediana", s:"203", l:"C/ Eduardo Naranjo"},
 {c:3, n:"Plaza de la Ermita de la Virgen de Tentudía", s:"66", l:"Avda. de Ramón y Cajal, 29 y Labrador, 70"},
 {c:4, n:"Parterres perimetrales del CEIP El Llano", s:"2.310", l:"Avda. de Ramón y Cajal"},
 {c:5, n:"Plaza de El Llano", s:"138", l:"Avda. Ramón y Cajal y C/ Eduardo Naranjo"},
 {c:6, n:"Plaza de los Donantes de Sangre", s:"785", l:"C/ Los Endrinales y C/ Sierra de Aguablanca"},
 {c:7, n:"Parque Cerro de la Fuente", s:"1.732", l:"Calles Cerro de la Fuente y Huerta Murcia"},
 {c:8, n:"Parque de El Tejar", s:"6.406", l:"Calles El Cañuelo, El Tejar y del Parque"},
 {c:9, n:"Piscina Municipal", s:"3.484", l:"C/ El Cañuelo, s/n"},
 {c:10, n:"Plaza de Las Linas", s:"433", l:"Calles El Cañuelo, San Ildefonso, del Parque y San Isidro"},
 {c:11, n:"Glorieta Avda. Portugal", s:"595", l:"Avda. de Portugal y Ronda de Calera de León"},
 {c:12, n:"Plaza de Correos", s:"78", l:"Paseo de Extremadura"},
 {c:13, n:"Plazuela del Escudo", s:"36", l:"C/ Los Templarios"},
 {c:14, n:"Plaza de Triana", s:"59", l:"Paseo de Extremadura"},
 {c:15, n:"Acceso N-630 por el sur", s:"152", l:"Paseo de Extremadura"},
 {c:16, n:"Jardineras repartidas por el casco urbano", s:"73 ud.", l:"Todo el casco urbano", disperso:true},
 {c:17, n:"Plazuela Puerto Encinillas", s:"154", l:"Travesía Puerto Encinillas, esquina a C/ Constitución"},
 {c:18, n:"Museo del Jamón", s:"1.573", l:"Paseo de Extremadura, 330"},
 {c:19, n:"La Rambla", s:"216", l:"Paseo de Extremadura"},
 {c:20, n:"Plazoleta Sierra de la Cruz", s:"1.876", l:"Avda. de Portugal, esquina a C/ Sierra de la Cruz"},
 {c:21, n:"UMDFE «Las Moreras – Antonio Morales Recio»", s:"3.931", l:"Avda. de Portugal, 29"},
 {c:22, n:"Parterres CEIP El Llano", s:"174", l:"Avda. Ramón y Cajal, s/n"},
 {c:23, n:"Parterres Avda. Ramón y Cajal", s:"431", l:"Avda. Ramón y Cajal"},
 {c:24, n:"Jardines de las cincuenta viviendas", s:"2.183", l:"Calles El Cañuelo, El Robledillo, Los Almendros y Arroyo del Moro"},
 {c:25, n:"Jardines del Centro de Salud", s:"981", l:"C/ Piedra del Águila, s/n"},
 {c:26, n:"Paseo «Marítimo»", s:"3.528", l:"C/ El Cañuelo y Ronda de Calera de León"},
 {c:27, n:"Isleta Cruz Roja", s:"36", l:"C/ El Sainés, intersección con Paseo de Extremadura"},
 {c:28, n:"Jardines Residencia de Ancianos", s:"55", l:"C/ Sol, 7"},
 {c:29, n:"Plazoleta Virgen de Gracia", s:"8", l:"C/ Virgen de Gracia, esquina a C/ Colón"},
 {c:30, n:"Arbolado disperso por el casco urbano", s:"", l:"Todo el casco urbano", disperso:true},
 {c:31, n:"Jardines del Cañuelo", s:"4.743", l:"Ronda de Calera de León"},
 {c:32, n:"Jardines calle Nueva", s:"1.379", l:"Calle Nueva"},
 {c:33, n:"Zona verde de «Las Moreras» (homenaje al colectivo LGTBI)", s:"4.475", l:"Ronda de Fuentes de León, C/ Madre del Agua y bulevar de Las Moreras"},
 {c:34, n:"Circuito Agility", s:"1.300", l:"Ronda de Segura de León"},
 {c:35, n:"Parque El Chorrito Alto (Parque Los Escobalitos)", s:"9.702", l:"Ronda general de Circunvalación, C/ El Chorrito y C/ Tierno Galván"},
 {c:36, n:"Nuevo aparcamiento en superficie de Paseo de Extremadura", s:"200", l:"CN-630"}
];
window.INV_ALMACENES = [
 {id:"nave", n:"Nave municipal", l:"Ronda de Segura de León, s/n", rc:["8791906QC3189S0001XL","8791921QC3189S0001AL"], restringido:false},
 {id:"portugal", n:"Almacén pequeño (acceso restringido)", l:"Avda. de Portugal, s/n", rc:["8890404QC3189S0001JL"], restringido:true}
];
/* Unidades formativas que aparecen en el parte de ejemplo. La oficina puede añadir más (o sus nombres) aquí. */
window.INV_UF = ["UF0019", "UF0020", "UF0021"];
window.INV_CATEGORIAS = [
 {c:"1", n:"Plantas", sub:[["1.1","Árboles"],["1.2","Arbustos"],["1.3","Hierbas"]]},
 {c:"2", n:"Mobiliario", sub:[["2.1","Maceteros"],["2.2","Bancos"],["2.3","Farolas"],["2.4","Fuentes"],["2.5","Otros (mobiliario)"]]},
 {c:"3", n:"Productos de mantenimiento"},
 {c:"4", n:"Materiales de obra y sistemas de riego"},
 {c:"5", n:"Maquinaria"},
 {c:"6", n:"Herramientas"},
 {c:"7", n:"EPI"},
 {c:"8", n:"Residuos"},
 {c:"9", n:"Otros no clasificables"}
];
