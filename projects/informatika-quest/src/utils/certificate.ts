import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'
export async function downloadCertificate(element:HTMLElement,name:string){const canvas=await html2canvas(element,{scale:2,backgroundColor:'#ffffff',useCORS:true});const pdf=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});pdf.addImage(canvas.toDataURL('image/png'),'PNG',0,0,297,210);pdf.save(`Informatika-Quest-${name.replace(/\s+/g,'-')}.pdf`)}
