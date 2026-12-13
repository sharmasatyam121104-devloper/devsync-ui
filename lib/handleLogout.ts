import clientCatchError from "./clientCatchError";
import httpRequest from "./http";

const handleLogout = async() => {
    try {
        await httpRequest.get('/user/logout')
        window.location.replace('/login')
    } 
    catch (error) {
        clientCatchError(error)    
    }
}

export default handleLogout;
